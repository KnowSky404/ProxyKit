import { describe, expect, test } from "bun:test";
import { existsSync, readdirSync, readFileSync } from "node:fs";

const root = new URL("../../", import.meta.url);
const ownRawPrefix = "https://raw.githubusercontent.com/KnowSky404/ProxyKit/main/";

test("each Loon plugin publishes exactly one valid calendar release version", () => {
  const directory = new URL("loon/plugins/", root);
  const plugins = readdirSync(directory).filter((name) => name.endsWith(".plugin"));
  expect(plugins.length).toBeGreaterThan(0);
  for (const name of plugins) {
    const content = readFileSync(new URL(name, directory), "utf8");
    const header = content.split(/^\s*\[/m, 1)[0];
    const versions = [...header.matchAll(/^#!date=(.*)$/gm)];
    expect(versions, name).toHaveLength(1);
    const version = versions[0][1];
    const match = version.match(/^([1-9]\d{3})(\d{2})(\d{2})(\d{2})(\d{2})$/);
    expect(match, name).not.toBeNull();
    const [, year, month, day, hour, minute] = match;
    const iso = `${year}-${month}-${day}T${hour}:${minute}:00.000Z`;
    const date = new Date(iso);
    expect(Number.isFinite(date.valueOf()), name).toBe(true);
    expect(date.toISOString(), name).toBe(iso);
  }
});

// Validate the HTTP-only subset used by these plugins, not a full Loon parser.
function readPlugin(name) {
  const source = readFileSync(new URL(`loon/plugins/${name}.plugin`, root), "utf8");
  const section = source.split("[Script]\n")[1].split("\n[MITM]")[0];
  const rules = section.trim().split("\n").map((line) => {
    const match = line.match(/^(request|response) if \$\{url\} ~= \/(.+)\/i then script\("([^"]+)", \{(.+)\}\) with (.+), enable=(?:true|\$\{(\w+)\})$/);
    if (!match) throw new Error(`Unsupported Script syntax: ${line}`);
    const [, phase, pattern, path, argument, options, toggle] = match;
    const names = argument.split(", ").map((value) => {
      const variable = value.match(/^\$\{(\w+)\}$/);
      if (!variable) throw new Error(`Invalid plugin argument: ${value}`);
      return variable[1];
    });
    return { phase, regex: new RegExp(pattern, "i"), path, names, options, toggle };
  });
  return { source, rules };
}

describe("Loon Script v2 plugin configuration", () => {
  for (const name of ["youtube", "youtube-enhance"]) {
    const compatibility = name === "youtube-enhance";
    test(`${name} preserves binary execution and declared object arguments`, () => {
      const { source, rules } = readPlugin(name);
      expect(source).toContain("#!loon_version=3.5.1(983)");
      const responses = rules.filter((rule) => rule.phase === "response");
      const requests = rules.filter((rule) => rule.phase === "request");
      expect(responses).toHaveLength(compatibility ? 7 : 1);
      expect(requests).toHaveLength(compatibility ? 2 : 1);
      const responseNames = compatibility
        ? ["captionLang", "blockUpload", "blockImmersive", "blockShorts", "debug"]
        : ["blockImmersive", "blockUpgrade", "debug"];
      for (const rule of responses) expect(rule.names).toEqual(responseNames);
      expect(requests[0].names).toEqual(compatibility ? responseNames : ["debug"]);
      if (compatibility) expect(requests[1].names).toEqual(["debug"]);

      const legacyRequest = `${ownRawPrefix}loon/scripts/youtube.request.js`;
      const upstreamResponse = "https://raw.githubusercontent.com/Maasea/sgmodule/master/Script/Youtube/youtube.response.js";
      const requestPath = compatibility ? legacyRequest : `${ownRawPrefix}loon/scripts/youtube/request.js`;
      const responsePath = compatibility ? upstreamResponse : `${ownRawPrefix}loon/scripts/youtube/response.js`;
      for (const rule of requests) expect(rule.path).toBe(requestPath);
      for (const rule of responses) expect(rule.path).toBe(responsePath);
      for (const rule of rules) {
        expect(rule.options).toMatch(/^tag="[^"]+", requires_body=true, binary_body_mode=true, timeout=60$/);
        for (const argument of rule.names) {
          expect(source).toMatch(new RegExp(`^${argument} = (switch|input),`, "m"));
        }
        if (rule.path.startsWith(ownRawPrefix)) {
          expect(existsSync(new URL(rule.path.slice(ownRawPrefix.length), root))).toBe(true);
        }
        if (!compatibility) expect(rule.toggle).toBeUndefined();
      }
    });

    test(`${name} keeps URL boundaries and case-insensitive matching`, () => {
      const { rules } = readPlugin(name);
      const responses = rules.filter((rule) => rule.phase === "response");
      const requests = rules.filter((rule) => rule.phase === "request");
      const api = "https://youtubei.googleapis.com/youtubei/v1/";
      const endpoints = ["player", "get_watch", "guide"];
      if (compatibility) endpoints.push("browse", "search", "next", "reel/reel_watch_sequence", "account/get_setting", "log_event");
      for (const endpoint of endpoints) {
        expect(responses.filter((rule) => rule.regex.test(api + endpoint))).toHaveLength(1);
        expect(responses.filter((rule) => rule.regex.test((api + endpoint + "?alt=proto").toUpperCase()))).toHaveLength(1);
        expect(responses.some((rule) => rule.regex.test(api + endpoint + "/other"))).toBe(false);
        expect(responses.some((rule) => rule.regex.test(api.replace(".com/", ".com.evil/") + endpoint))).toBe(false);
      }
      expect(responses.some((rule) => rule.regex.test(api + "browse"))).toBe(compatibility);
      const init = "https://rr1---sn-test.googlevideo.com/initplayback?oad=1&ack=1";
      expect(requests[0].regex.test(init)).toBe(true);
      expect(requests[0].regex.test(init.toUpperCase())).toBe(true);
      expect(requests[0].regex.test(init.replace("&ack=1", ""))).toBe(false);
      expect(requests[0].regex.test(init.replace("googlevideo.com", "example.com"))).toBe(false);
      if (compatibility) expect(requests[1].regex.test(api + "log_event?alt=proto")).toBe(true);
    });
  }
});

test("YouTube Enhance keeps optional routes independent and disables the whole InitPlayback flow together", () => {
  const { source, rules } = readPlugin("youtube-enhance");
  const api = "https://youtubei.googleapis.com/youtubei/v1/";
  const cases = [
    ["response", `${api}player`],
    ["response", `${api}get_watch`],
    ["response", `${api}guide`],
    ["response", `${api}browse`, "filterBrowseAds"],
    ["response", `${api}search`, "filterSearchAds"],
    ["response", `${api}next`, "filterNextAds"],
    ["response", `${api}reel/reel_watch_sequence`, "filterShortsAds"],
    ["response", `${api}account/get_setting`, "rewriteAccountSettings"],
    ["response", `${api}log_event`, "handleInitPlayback"],
    ["request", `${api}log_event?alt=proto`, "handleInitPlayback"],
    ["request", "https://rr1---sn-test.googlevideo.com/initplayback?oad=1&ack=1", "handleInitPlayback"],
  ];
  const switches = new Set(cases.map(([, , toggle]) => toggle).filter(Boolean));
  for (const toggle of switches) {
    expect(source).toMatch(new RegExp(`^${toggle} = switch,true,type=boolean,tag=`, "m"));
  }

  for (const disabled of [null, ...switches]) {
    const active = rules.filter((rule) => rule.toggle !== disabled);
    for (const [phase, url, toggle] of cases) {
      const matches = active.filter((rule) => rule.phase === phase && rule.regex.test(url));
      expect(matches.map((rule) => rule.toggle), `${phase} ${url}, ${disabled ?? "all enabled"}`).toEqual(
        disabled === toggle ? [] : [toggle],
      );
    }
  }
});
