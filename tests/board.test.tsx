// @vitest-environment jsdom
import * as React from "react";
import { beforeEach, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MockRepository } from "../demo/MockRepository";
import { Board } from "../src/webparts/board/Board";
import { pageOf, size } from "../src/webparts/board/model";
import type { SPHttpClient } from "@microsoft/sp-http";
import { SharePointRepository } from "../src/webparts/board/SharePointRepository";
const member = new MockRepository();
beforeEach(() => localStorage.clear());
it("keeps pages disjoint", async () => {
  const p = await member.page("topics", 1);
  const q = await member.page("topics", 1, p.next);
  expect(p.entries.length).toBe(size);
  expect(new Set(p.entries.concat(q.entries).map((x) => x.id)).size).toBe(12);
  expect(pageOf(q.entries).next).toBeUndefined();
});
it("rejects reader writes and changes to other authors", async () => {
  const reader = new MockRepository(true);
  await expect(reader.create("posts", 1, "hello")).rejects.toThrow("403");
  await expect(
    member.update("topics", await member.topic(1), "hi"),
  ).rejects.toThrow("403");
});
it("rejects blank and orphan replies", async () => {
  await expect(member.create("posts", 1, "  ")).rejects.toThrow();
  await expect(member.create("posts", 999, "test")).rejects.toThrow();
});
it("prevents stale edits", async () => {
  const item = await member.topic(
    await member.create("topics", 1, "first", "title"),
  );
  await member.update("topics", item, "second");
  await expect(member.update("topics", item, "third")).rejects.toThrow("412");
});
it("uses a conditional merge and propagates REST conflicts", async () => {
  const fetch = vi.fn().mockResolvedValue({ ok: false, status: 412 });
  const api = new SharePointRepository(
    { fetch } as unknown as SPHttpClient,
    "https://example.test",
    {} as Parameters<SPHttpClient["fetch"]>[1],
  );
  const item = await member.topic(1);
  await expect(api.update("topics", item, "updated")).rejects.toThrow("412");
  expect(fetch.mock.calls[0][2].headers["IF-MATCH"]).toBe(item.version);
  expect(JSON.parse(fetch.mock.calls[0][2].body)).toEqual({
    BBText: "updated",
  });
});
it("filters and bounds REST requests", async () => {
  const fetch = vi.fn().mockResolvedValue({
    ok: true,
    status: 200,
    json: async () => ({ value: [] }),
  });
  const api = new SharePointRepository(
    { fetch } as unknown as SPHttpClient,
    "https://example.test",
    {} as Parameters<SPHttpClient["fetch"]>[1],
  );
  await api.page("posts", 1, 20);
  expect(fetch.mock.calls[0][0]).toContain(
    "BBParentId eq 1 and Id gt 20&$orderby=Id asc&$top=11",
  );
});
it("offers a retry when opening fails", async () => {
  const api = new MockRepository();
  vi.spyOn(api, "open").mockRejectedValue(new Error("503"));
  render(<Board repo={api} german={false} />);
  expect((await screen.findByRole("alert")).textContent).toContain("Retry");
});
import { Message } from "../src/webparts/board/Editor";
import {
  activity,
  marker,
  remember,
  unread,
} from "../src/webparts/board/activity";
it("renders formatting without executing HTML, links with unsafe schemes or remote images", () => {
  const view = render(
    <Message
      body={
        "**Safe**\n\n<script>alert(1)</script>\n\n![image](https://example.test/a.png) [bad](javascript:alert) [ok](https://example.test)"
      }
    />,
  );
  expect(view.container.querySelector("strong")?.textContent).toBe("Safe");
  expect(view.container.querySelector("script,img")).toBeNull();
  expect(view.container.querySelectorAll("a")).toHaveLength(1);
  expect(view.container.querySelector("a")?.href).toBe("https://example.test/");
});
it("counts opening posts exactly once and isolates read markers", async () => {
  const snapshot = await member.snapshot();
  const stats = activity(snapshot);
  expect(stats.forums.get(1)?.posts).toBe(13);
  expect(stats.forums.get(1)?.topics).toBe(12);
  const thread = stats.threads.get(12)!;
  const key = marker("web", 1, 12);
  expect(unread(key, thread)).toBe(true);
  remember(key, thread.last.id);
  remember(key, 0);
  expect(unread(key, thread)).toBe(false);
  expect(unread(marker("other-web", 1, 12), thread)).toBe(true);
  expect(unread(marker("web", 2, 12), thread)).toBe(true);
});
it("bounds SharePoint summaries without downloading post bodies", async () => {
  const fetch = vi.fn().mockResolvedValue({
    ok: true,
    status: 200,
    json: async () => ({ value: [], "@odata.nextLink": "more" }),
  });
  const api = new SharePointRepository(
    { fetch } as unknown as SPHttpClient,
    "https://example.test",
    {} as Parameters<SPHttpClient["fetch"]>[1],
  );
  expect((await api.snapshot()).partial).toBe(true);
  expect(fetch).toHaveBeenCalledTimes(2);
  for (const [url] of fetch.mock.calls) {
    expect(url).toContain("$top=201");
    expect(url).not.toContain("BBText");
  }
});
import { match } from "../src/webparts/board/model";
it("iterates older search windows without losing or duplicating posts", async () => {
  for (let x = 0; x < 82; x++) await member.create("posts", 1, "reply " + x);
  const a = await member.scan(),
    b = await member.scan(a.next),
    c = await member.scan(b.next);
  const hits = [...a.hits, ...b.hits, ...c.hits];
  expect(
    new Set(hits.filter((x) => x.reply).map((x) => x.reply!.id)).size,
  ).toBe(84);
  expect(hits.length).toBe(99);
  expect(c.next).toBeUndefined();
  expect(hits.filter((x) => match(x, "Copenhagen", 1, "mia", "")).length).toBe(
    1,
  );
  expect(hits.filter((x) => match(x, "Copenhagen", 3, "", "")).length).toBe(0);
});
it("denies administrative and reader actions in the demo repository", async () => {
  await expect(member.signal(12, "pin", "1")).rejects.toThrow("403");
  await expect(member.addForum("x", "x", "x")).rejects.toThrow("403");
  await expect(
    new MockRepository(true).signal(12, "topics:12", "thanks"),
  ).rejects.toThrow("403");
  await expect(member.signal(12, "posts:1", "invalid")).rejects.toThrow();
});
it("rejects stale community updates", async () => {
  await member.signal(12, "posts:1", "thanks");
  const row = (await member.signals(12, false)).rows[0];
  await member.signal(12, "posts:1", "idea", row);
  await expect(member.signal(12, "posts:1", "like", row)).rejects.toThrow(
    "412",
  );
});
it("sends pins only to the protected control list and never retries a write", async () => {
  const fetch = vi.fn().mockResolvedValue({ ok: false, status: 503 });
  const repo = new SharePointRepository(
    { fetch } as unknown as SPHttpClient,
    "https://example.test",
    {} as Parameters<SPHttpClient["fetch"]>[1],
  );
  await expect(repo.signal(12, "pin", "1")).rejects.toThrow("503");
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(fetch.mock.calls[0][0]).toContain("getbytitle('BBControls')");
  expect(JSON.parse(fetch.mock.calls[0][2].body)).toEqual({
    Title: "pin",
    BBParentId: 12,
    BBText: "1",
  });
});
it("retries throttled reads only within the wait budget", async () => {
  const fetch = vi
    .fn()
    .mockResolvedValueOnce({
      ok: false,
      status: 429,
      headers: new Headers({ "Retry-After": "0" }),
    })
    .mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({ value: [] }),
    });
  const repo = new SharePointRepository(
    { fetch } as unknown as SPHttpClient,
    "https://example.test",
    {} as Parameters<SPHttpClient["fetch"]>[1],
  );
  expect((await repo.page("topics", 1)).entries).toEqual([]);
  expect(fetch).toHaveBeenCalledTimes(2);
});
