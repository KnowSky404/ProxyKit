import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";

const plugin = readFileSync(new URL("../../loon/plugins/coolapk.plugin", import.meta.url), "utf8");
const api = "https://api.coolapk.com/v6";
const dailyNewsRoute = "#/feed/multiTagFeedList?tag=今日热点%2c每日游戏资讯";

// Parse the guarded response rules used by Coolapk and leave the action to its own checks.
const rewrites = plugin.split("[Rewrite]\n")[1].split("\n[MITM]")[0]
  .split("\n").filter((line) => line.trim() && !line.startsWith("#")).map((line) => {
    const match = line.match(/^response if \$\{(\w+)\} == true && \$\{url\} ~= \/(.+)\/(i?) && (.+?) then (.+)$/);
    if (!match) throw new Error(`Expected a switch-controlled Coolapk rewrite: ${line}`);
    const [, toggle, pattern, flags, condition, action] = match;
    return { toggle, url: new RegExp(pattern, flags), condition, action };
  });

test("Coolapk defaults all features on and isolates each switch", () => {
  const featureUrls = {
    filterSplashAds: [`${api}/main/init`, `${api}/sponsor/loadAd?pid=splash_945`],
    filterReplyAds: [`${api}/feed/replyList?id=1&page=2`],
    filterDetailAds: [`${api}/feed/detail?id=1`],
    filterHeadlineAds: [`${api}/main/indexV8?page=1`],
    filterDailyNewsAds: [`${api}/page/dataList?url=${encodeURIComponent(dailyNewsRoute)}`],
  };
  const switches = plugin.split("[Argument]\n")[1].split("\n[Rewrite]")[0].trim()
    .split("\n").map((line) => {
      const match = line.match(/^(\w+) = switch,true,type=boolean,tag=[^,]+,desc=.+$/);
      if (!match) throw new Error(`Expected a labeled switch enabled by default: ${line}`);
      return match[1];
    });
  expect(switches).toEqual(Object.keys(featureUrls));
  expect(rewrites).toHaveLength(Object.values(featureUrls).flat().length);

  for (const disabled of [null, ...switches]) {
    const activeRules = rewrites.filter((rewrite) => rewrite.toggle !== disabled);
    for (const [toggle, urls] of Object.entries(featureUrls)) {
      for (const url of urls) {
        const matchingSwitches = activeRules.filter((rewrite) => rewrite.url.test(url)).map((rewrite) => rewrite.toggle);
        expect(matchingSwitches, `${url} with ${disabled ?? "all enabled"}`).toEqual(disabled === toggle ? [] : [toggle]);
      }
    }
  }
});

test("Coolapk serves an empty list only for the dedicated splash placement", () => {
  const rule = rewrites.find((rewrite) => rewrite.action.startsWith("response.body.mock("));
  const mock = rule?.action.match(/^response\.body\.mock\("json", (".+"), 200\)$/);
  if (!mock) throw new Error("Expected an empty splash placement mock");
  expect(rule.condition).toBe('${request.method} == "GET"');
  expect(JSON.parse(JSON.parse(mock[1]))).toEqual({ data: [] });

  const pattern = rule.url;
  const endpoint = `${api}/sponsor/loadAd`;
  expect(endpoint + "?adn=gromore&count=1&pid=splash_945").toMatch(pattern);
  expect(endpoint + "?pid=splash_945&adn=gromore").toMatch(pattern);
  for (const url of [
    endpoint,
    endpoint + "?pid=splash_9450",
    endpoint + "?pid=feed_945",
    endpoint + "?otherpid=splash_945",
    endpoint + "/other?pid=splash_945",
    endpoint.replace(".com/", ".com.example/") + "?pid=splash_945",
  ]) {
    expect(url).not.toMatch(pattern);
  }
});

function jsonRewriteUrl(toggle) {
  const rule = rewrites.find((rewrite) => rewrite.toggle === toggle && rewrite.action.startsWith("response.json.jq("));
  if (!rule) throw new Error(`Expected a JSON response rewrite for ${toggle}`);
  expect(rule.condition).toBe('${response.status} == 200');
  return rule.url;
}

test("Coolapk matches only the homepage headline endpoint across pages", () => {
  const urlPattern = jsonRewriteUrl("filterHeadlineAds");
  const endpoint = `${api}/main/indexV8`;
  for (const url of [
    endpoint,
    endpoint + "?page=1",
    endpoint + "?page=1&firstItem=100&lastItem=99",
    endpoint + "?firstItem=100&lastItem=99&page=3",
  ]) {
    expect(url).toMatch(urlPattern);
  }

  for (const url of [
    endpoint + "0?page=1",
    endpoint + "/other?page=1",
    endpoint.replace("https:", "http:"),
    endpoint.replace("api.", "api2."),
    endpoint.replace(".com/", ".com.example/"),
    endpoint.replace("main/indexV8", "main/init"),
    endpoint.replace("main/indexV8", "page/dataList") + "?page=1",
  ]) {
    expect(url).not.toMatch(urlPattern);
  }
});

test("Coolapk only matches the captured daily news All feed", () => {
  const urlPattern = jsonRewriteUrl("filterDailyNewsAds");
  const endpoint = `${api}/page/dataList`;
  const route = dailyNewsRoute;
  const feed = encodeURIComponent(route + "&feedType=0");
  const lowercaseEscapes = feed.replace(/%[0-9A-F]{2}/g, (escape) => escape.toLowerCase());
  for (const url of [
    endpoint + "?page=1&title=%E5%85%A8%E9%83%A8&url=" + feed,
    endpoint + "?url=" + feed + "&page=2",
    endpoint + "?page=3&url=" + lowercaseEscapes + "&title=%E5%85%A8%E9%83%A8",
    endpoint + "?url=" + encodeURIComponent(route),
  ]) {
    expect(url).toMatch(urlPattern);
  }

  for (const url of [
    endpoint + "?url=V8_JINRI_NEWS",
    endpoint + "?url=" + encodeURIComponent("#/feed/multiTagFeedList?tag=每日游戏资讯"),
    endpoint + "?url=" + encodeURIComponent(route + "%2c其他话题"),
    endpoint + "?url=" + encodeURIComponent(route.replace("multiTagFeedList", "multiTagFeedListExtra")),
    endpoint + "?otherUrl=" + feed,
    endpoint + "Extra?url=" + feed,
    endpoint.replace(".com/", ".com.example/") + "?url=" + feed,
  ]) {
    expect(url).not.toMatch(urlPattern);
  }
});
