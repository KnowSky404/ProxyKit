import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";

const plugin = readFileSync(new URL("../../loon/plugins/coolapk.plugin", import.meta.url), "utf8");

test("Coolapk serves an empty list only for the dedicated splash placement", () => {
  const rule = plugin.split("\n").find((line) => line.includes("response.body.mock("));
  const rewrite = rule?.match(
    /^response if \$\{url\} ~= \/(.+)\/ && \$\{request\.method\} == "GET" then response\.body\.mock\("json", (".+"), 200\)$/,
  );
  if (!rewrite) throw new Error("Expected a GET-only mock for the Coolapk splash placement");
  const pattern = new RegExp(rewrite[1]);
  expect(JSON.parse(JSON.parse(rewrite[2]))).toEqual({ data: [] });

  const endpoint = "https://api.coolapk.com/v6/sponsor/loadAd";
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

function rewriteUrlPattern(path) {
  const rule = plugin.split("\n").find((line) => line.startsWith("response if ") && line.includes(path.replaceAll("/", "\\/")));
  const rewrite = rule?.match(
    /^response if \$\{url\} ~= \/(.+)\/(i?) && \$\{response\.status\} == 200 then response\.json\.jq\(.+\)$/,
  );
  if (!rewrite) throw new Error("Expected a JSON response rewrite for Coolapk " + path);
  return new RegExp(rewrite[1], rewrite[2]);
}

test("Coolapk matches only the homepage headline endpoint across pages", () => {
  const urlPattern = rewriteUrlPattern("/v6/main/indexV8");
  const endpoint = "https://api.coolapk.com/v6/main/indexV8";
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
  const urlPattern = rewriteUrlPattern("/v6/page/dataList");
  const endpoint = "https://api.coolapk.com/v6/page/dataList";
  const route = "#/feed/multiTagFeedList?tag=今日热点%2c每日游戏资讯";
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
