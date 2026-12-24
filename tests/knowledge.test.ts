// @vitest-environment jsdom
import "./dom";
import { it, expect, vi, afterEach } from "vitest";
import {
  answers,
  article,
  articleText,
  related,
  tags,
} from "../src/webparts/board/Knowledge";
import { tally, topicName } from "../src/webparts/board/CommunityHub";
import { recent, topicUrl } from "../src/webparts/board/Digest";
import { MockRepository } from "../demo/MockRepository";
const repo = new MockRepository();
afterEach(() => {
  localStorage.clear();
  vi.restoreAllMocks();
});
const control = {
  id: 1,
  user: 1,
  target: "answer",
  value: "2",
  version: "1",
  topic: 14,
};
it("honors removed solutions", () => {
  expect(
    answers({
      rows: [control, { ...control, id: 2, value: "0" }],
      partial: false,
    }).size,
  ).toBe(0);
});
it("exports both authors, content and a source", async () => {
  const a = await article(repo, await repo.topic(14));
  const text = articleText(a, (en) => en);
  for (const value of [
    a.topic.author,
    a.solution!.author,
    a.solution!.body,
    "#bb/3/14/1",
  ])
    expect(text).toContain(value);
});
it("rejects a reply from a different thread", async () => {
  const other = (await repo.posts([1]))[0];
  vi.spyOn(repo, "posts").mockResolvedValue([{ ...other, id: 2 }]);
  await expect(article(repo, await repo.topic(14))).rejects.toThrow("404");
});
it("refuses a stale solution", async () => {
  vi.spyOn(repo, "posts").mockResolvedValue([]);
  await expect(article(repo, await repo.topic(14))).rejects.toThrow("404");
});
it("retains the page path without query data or credentials", async () => {
  const topic = await repo.topic(14);
  expect(
    topicUrl(topic, "https://tenant.example/sites/a/Forum.aspx?secret=a#bb"),
  ).toBe("https://tenant.example/sites/a/Forum.aspx#bb/3/14");
  expect(topicUrl(topic, "file:///tmp/demo")).toBe("#bb/3/14");
});
it("uses the last public vote per member", () => {
  const v = { ...control, target: "poll:14", value: "yes" };
  expect(
    tally([v, { ...v, id: 2, value: "no" }, { ...v, user: 2 }], v.target),
  ).toEqual([1, 1, 0]);
  expect(tally([v, { ...v, id: 2, value: "" }], v.target)).toEqual([0, 0, 0]);
});
it("rejects polling by a reader", async () => {
  await expect(
    new MockRepository(true).signal(14, "poll:14", "yes"),
  ).rejects.toThrow("403");
});
it("normalizes multilingual tags", () => {
  expect(tags("#M365 #m365 #日本語 #Büro")).toEqual([
    "#m365",
    "#日本語",
    "#büro",
  ]);
  expect(topicName("[Q] Question")).toBe("Question");
});
it("ranks related titles without network searches", async () => {
  expect(
    related("[Q] Shared documents", (await repo.snapshot()).topics, 3)[0].id,
  ).toBe(14);
});
it("includes old topics with recent replies but excludes other forums", async () => {
  const s = await repo.snapshot();
  const now = Date.now();
  s.topics.find((t) => t.id === 14)!.created = "2020-01-01T00:00:00Z";
  expect(recent(s, 1, 3, now).map((x) => x.topic.id)).toEqual([14]);
  expect(recent(s, 1, 3, now + 86400000)).toEqual([]);
});

it("exports selected FAQ sources and reports unavailable candidates without fabricating content",async()=>{
 const {exportFaq}=await import("../src/webparts/board/Knowledge");
 const topic=await repo.topic(14);
 const result=await exportFaq(repo,[topic,{...topic,id:987}],en=>en);
 expect(result.included).toBe(1);expect(result.omitted).toBe(1);
 expect(result.text).toContain(topic.body);expect(result.text).toContain("Unavailable or changed: 1");
});
it("exports a source-linked adaptive card without query parameters",async()=>{
 const {discussionCard}=await import("../src/webparts/board/Digest");
 const topic=await repo.topic(14);
 const card=JSON.parse(discussionCard(topic,en=>en,"https://tenant.example/sites/a/SitePages/board.aspx?secret=test"));
 expect(card.type).toBe("AdaptiveCard");expect(card.actions[0].url).toBe("https://tenant.example/sites/a/SitePages/board.aspx#bb/3/14");
 expect(JSON.stringify(card)).not.toContain("secret");
});

it("Teams source links remain internal when no canonical board page has been configured",async()=>{
 const topic=await repo.topic(14);
 expect(topicUrl(topic,"")).toBe("#bb/3/14");
 const {discussionCard}=await import("../src/webparts/board/Digest");
 expect(JSON.parse(discussionCard(topic,en=>en,"")).actions).toEqual([]);
 const {articleText,article}=await import("../src/webparts/board/Knowledge");
 expect(articleText(await article(repo,topic),en=>en,"")).toContain("#bb/3/14/1");
});
