// @vitest-environment jsdom
import "./dom";
import * as React from "react";
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { SPHttpClient } from "@microsoft/sp-http";
import { MockRepository } from "../demo/MockRepository";
import { Board } from "../src/webparts/board/Board";
import { SharePointRepository } from "../src/webparts/board/SharePointRepository";

function repository(fetch: ReturnType<typeof vi.fn>) {
  return new SharePointRepository(
    { fetch } as unknown as SPHttpClient,
    "https://example.test",
    {} as Parameters<SPHttpClient["fetch"]>[1],
  );
}

function response(body: object, tag = "") {
  return {
    ok: true,
    status: 200,
    json: async () => body,
    headers: new Headers({ ETag: tag }),
  };
}

afterEach(() => {
  cleanup();
  history.replaceState(null, "", "/");
  localStorage.clear();
});
import { assess } from "../src/webparts/board/schema";
import matrix from "../src/webparts/board/schema-matrix.json";
import { diff } from "../src/webparts/board/PostHistory";
import { Message } from "../src/webparts/board/Editor";
import { explain } from "../src/webparts/board/errors";
import { Stats } from "../src/webparts/board/Overview";
const uuid = "aaaaaaa1-bbbb-4ccc-8ddd-eeeeeeeeeeee";
const field = {
  InternalName: "BBRequestId",
  TypeAsString: "Text",
  Indexed: true,
  EnforceUniqueValues: true,
  Required: false,
};
const fail = (status: number) => ({
  status,
  ok: false,
  headers: new Headers({ "Retry-After": "0" }),
});
const admin = () => new MockRepository(false, true);
it("only infers legacy on complete and readable storage", async () => {
  const { probes } = await admin().schema();
  expect(assess(matrix, probes, "1.1")).toMatchObject({
    ok: true,
    enabled: ["BBTopics", "BBPosts"],
  });
  for (const p of probes)
    p.fields = p.fields?.filter((f) => f.InternalName !== field.InternalName);
  expect(assess(matrix, probes, "").version).toBe("1.0");
  expect(assess(matrix, probes, "1.1").ok).toBe(false);
  expect(assess(matrix, probes, undefined).version).toBe("unknown");
  for (const [error, code] of [
    ["403", "permission.read"],
    ["404", "list.missing"],
    ["503", "schema.unreadable"],
  ]) {
    const r = assess(
      matrix,
      [{ name: "BBForums", error }, ...probes.slice(1)],
      "",
    );
    expect(r.version).toBe("unknown");
    expect(r.issues[0].code).toBe(code);
  }
});
it.each([
  ["Indexed", "field.noindex"],
  ["EnforceUniqueValues", "field.nonunique"],
  ["TypeAsString", "field.type"],
])("requires %s for unique submissions", async (prop, code) => {
  const { probes } = await admin().schema();
  Object.assign(
    probes[1].fields!.find((f) => f.InternalName === "BBRequestId")!,
    { [prop]: false },
  );
  const report = assess(matrix, probes, "1.1");
  expect(report.issues[0].code).toBe(code);
  expect(report.enabled).toEqual(["BBPosts"]);
  const fetch = vi
    .fn()
    .mockResolvedValue(response({ value: [{ ...field, [prop]: false }] }));
  await expect(
    repository(fetch).create("posts", 1, "a", "", uuid),
  ).rejects.toThrow("request.invalid");
  expect(fetch).toHaveBeenCalledTimes(1);
});
it("blocks writes when metadata cannot be verified", async () => {
  const fetch = vi.fn().mockResolvedValue(fail(403));
  await expect(
    repository(fetch).create("posts", 1, "a", "", uuid),
  ).rejects.toThrow("permission.read");
  expect(fetch).toHaveBeenCalledTimes(1);
});
it("does not post unknown fields to legacy lists or downgrade protected retries", async () => {
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(response({ value: [] }))
    .mockResolvedValueOnce(response({ Id: 9 }))
    .mockResolvedValueOnce(response({ value: [] }));
  const api = repository(fetch);
  expect(await api.create("posts", 1, "a", "", uuid)).toBe(9);
  expect(JSON.parse(fetch.mock.calls[1][2].body)).not.toHaveProperty(
    "BBRequestId",
  );
  await expect(api.create("posts", 1, "a", "", uuid, true)).rejects.toThrow(
    "schema.unreadable",
  );
  expect(fetch).toHaveBeenCalledTimes(3);
});
const post = {
  Id: 7,
  Title: "Reply",
  BBText: "Hello",
  BBParentId: 1,
  Author: { Id: 2, Title: "Sam" },
  BBRequestId: uuid,
};
function submission() {
  return vi
    .fn()
    .mockResolvedValueOnce(response({ value: [field] }))
    .mockResolvedValueOnce(response({ Id: 2 }));
}
it("recovers a lost POST response then resolves the same UUID after a conflict", async () => {
  const fetch = submission()
    .mockRejectedValueOnce(Error("offline"))
    .mockResolvedValueOnce(response({ value: [post] }))
    .mockResolvedValueOnce(response({ value: [field] }))
    .mockResolvedValueOnce(response({ Id: 2 }))
    .mockResolvedValueOnce(fail(409))
    .mockResolvedValueOnce(response({ value: [post] }));
  const api = repository(fetch);
  for (let i = 0; i < 2; i++) {
    expect(await api.create("posts", 1, "Hello", "", uuid)).toBe(7);
    expect(JSON.parse(fetch.mock.calls[2 + i * 4][2].body).BBRequestId).toBe(
      uuid,
    );
    expect(fetch.mock.calls[3 + i * 4][0]).toContain("BBPosts");
  }
});
it.each([
  { Author: { Id: 4 } },
  { BBParentId: 2 },
  { Title: "Other" },
  { BBText: "Different" },
  { BBRequestId: "foreign" },
])("rejects mismatched replays %j", async (change) => {
  const fetch = submission()
    .mockResolvedValueOnce(fail(400))
    .mockResolvedValueOnce(response({ value: [{ ...post, ...change }] }));
  await expect(
    repository(fetch).create("posts", 1, "Hello", "", uuid),
  ).rejects.toThrow("request.mismatch");
});
it("preserves validation errors on empty lookup", async () => {
  const fetch = submission()
    .mockResolvedValueOnce(fail(400))
    .mockResolvedValueOnce(response({ value: [] }));
  await expect(
    repository(fetch).create("posts", 1, "Hello", "", uuid),
  ).rejects.toThrow("400");
});
it("retains a draft UUID through manual retry", async () => {
  history.replaceState(null, "", "/#bb/1/12");
  const repo = new MockRepository();
  const create = vi
    .spyOn(repo, "create")
    .mockRejectedValue(Error("request.unknown"));
  render(<Board repo={repo} german={false} />);
  fireEvent.click(await screen.findByRole("button", { name: "Reply" }));
  fireEvent.change(await screen.findByLabelText("Message"), {
    target: { value: "Retry once" },
  });
  for (let i = 0; i < 2; i++) {
    const btn = await screen.findByRole("button", { name: "Publish" });
    fireEvent.click(btn);
    await screen.findByText(/Submission status unknown/);
  }
  expect(create).toHaveBeenCalledTimes(2);
  expect(create.mock.calls[0][4]).toBeTruthy();
  expect(create.mock.calls[1][4]).toBe(create.mock.calls[0][4]);
}, 15000);
it("opens diagnostics even with a broken catalog", async () => {
  history.replaceState(null, "", "/#bb/diagnostics");
  const repo = admin(),
    open = vi.spyOn(repo, "open").mockRejectedValue(Error("404"));
  const r = await repo.schema();
  r.probes[0].error = "404";
  vi.spyOn(repo, "schema").mockResolvedValue(assess(matrix, r.probes, ""));
  render(<Board repo={repo} german />);
  expect(await screen.findByText(/Liste fehlt/)).toBeTruthy();
  expect(open).not.toHaveBeenCalled();
});
it("denies diagnostics before requesting lists", async () => {
  const fetch = vi
    .fn()
    .mockResolvedValue(response({ EffectiveBasePermissions: { Low: "7" } }));
  await expect(repository(fetch).schema()).rejects.toThrow("403");
  expect(fetch).toHaveBeenCalledTimes(1);
});
it("compares changed lines, repeats and large inputs", () => {
  expect(diff("a\nb\na", "a\nc\na")).toMatchObject({
    added: ["c"],
    removed: ["b"],
  });
  expect(diff("a\na", "a").removed).toEqual(["a"]);
  expect(diff("", "").added).toEqual([]);
  expect(diff("\n".repeat(900), "\n".repeat(900)).whole).toBe(true);
});
it("keeps all three versions across two edits", async () => {
  const api = admin(),
    id = await api.create("topics", 1, "First", "Test");
  for (const body of ["Second", "Third"])
    await api.update("topics", await api.topic(id), body);
  expect((await api.versions("topics", id)).rows.map((x) => x.text)).toEqual([
    "Third",
    "Second",
    "First",
  ]);
});
it("caps version pages and distinguishes access from missing history", async () => {
  const api = repository(
    vi
      .fn()
      .mockResolvedValueOnce(
        response({
          value: Array(51).fill({
            VersionLabel: "1",
            BBText: "Hello",
            CreatedBy: { Title: "Jamie" },
          }),
        }),
      )
      .mockResolvedValueOnce(fail(403))
      .mockResolvedValueOnce(fail(404)),
  );
  const p = await api.versions("posts", 7);
  expect(p.more).toBe(true);
  expect(p.rows).toHaveLength(50);
  await expect(api.versions("posts", 7)).rejects.toThrow("403");
  await expect(api.versions("posts", 7)).rejects.toThrow("history.unavailable");
});
const ids = [uuid, uuid.replace("1", "2")];
function indexed() {
  return vi
    .fn()
    .mockResolvedValueOnce(response({ Id: ids[0] }))
    .mockResolvedValueOnce(response({ Id: ids[1] }));
}
it("hydrates identical numeric IDs from separate lists and pages the index", async () => {
  const Rows = ids.map((Value) => ({
    Cells: [
      { Key: "ListId", Value },
      { Key: "ListItemID", Value: "7" },
    ],
  }));
  const fetch = indexed()
    .mockResolvedValueOnce(
      response({
        PrimaryQueryResult: {
          RelevantResults: { TotalRows: 4, Table: { Rows } },
        },
      }),
    )
    .mockResolvedValueOnce(response({ value: [post] }))
    .mockResolvedValueOnce(response({ value: [{ ...post, BBParentId: 7 }] }));
  const result = await repository(fetch).search("hello");
  expect(result.hits).toHaveLength(2);
  expect(result.next?.start).toBe(2);
  expect(fetch.mock.calls[3][0]).toContain("BBTopics");
  expect(fetch.mock.calls[4][0]).toContain("BBPosts");
});
it.each([403, 400])("labels search fallback on %i", async (status) => {
  const api = repository(
    indexed()
      .mockResolvedValueOnce(fail(status))
      .mockResolvedValue(response({ value: [] })),
  );
  expect(await api.search("text")).toMatchObject({
    source: "fallback",
    reason: String(status),
  });
});
it("does not amplify throttling with a fallback scan", async () => {
  const fetch = indexed().mockResolvedValue(fail(429));
  await expect(repository(fetch).search("x")).rejects.toThrow("429");
  expect(fetch).toHaveBeenCalledTimes(5);
});
it("blocks SVG and data links", () => {
  const view = render(
    <Message body={'<svg onload="alert(1)"/> [bad](data:text/html,test)'} />,
  );
  expect(view.container.querySelector("svg,a")).toBeNull();
});
it.each([
  "400",
  "401",
  "403",
  "404",
  "409",
  "412",
  "429",
  "503",
  "Missing ETag",
  "request.invalid",
  "permission.read",
])("localizes %s", (code) => {
  const en = explain(Error(code), (a) => a),
    de = explain(Error(code), (_, b) => b);
  expect(en).not.toBe(de);
  expect(de).not.toContain("Einrichtung prüfen");
});
it("reports observed forum totals instead of the global window", async () => {
  const db = await admin().snapshot();
  const snapshot = { partial: true, topics: db.topics.slice(0, 1), posts: [] };
  const view = render(
    <Stats
      snapshot={snapshot}
      forum={snapshot.topics[0].parent}
      stamp={(x) => x}
      t={(x) => x}
      scope="demo"
      user={1}
    />,
  );
  expect(view.container.textContent).toContain("1+");
  expect(view.container.textContent).not.toContain("200+");
});

import { searchPath, hydrate } from "../src/webparts/board/SearchIndex";
it("requires both distinct list IDs", () => {
  for (const bad of [[], [uuid], [uuid, uuid], ["broken", uuid]])
    expect(() => searchPath("text", 0, bad)).toThrow("search.invalid");
});
it.each(["*", "%", "_", "..."])(
  "rejects punctuation-only input %s without scanning",
  async (q) => {
    const fetch = indexed();
    await expect(repository(fetch).search(q)).rejects.toThrow("400");
    expect(fetch).toHaveBeenCalledTimes(2);
  },
);
it("quotes Unicode terms and keeps OData values inside the query", () => {
  const path = searchPath("O'Brien &a=b 東京 *", 0, ids);
  const params = new URL(path, "https://example.test").searchParams;
  expect(params.get("querytext")).toContain(`"O''Brien" AND "&a=b" AND "東京"`);
  expect(params.get("a")).toBeNull();
  expect(params.get("rowlimit")).toBe("41");
});
const hitRow = (Value: string, id = "1") => ({
  Cells: [
    { Key: "ListId", Value },
    { Key: "ListItemID", Value: id },
  ],
});
function pageOfRows(Rows: ReturnType<typeof hitRow>[]) {
  return { PrimaryQueryResult: { RelevantResults: { Table: { Rows } } } };
}
it("normalizes list IDs, drops malformed and foreign hits before reading", async () => {
  const row = await admin().topic(1);
  const read = vi.fn(async (kind: string, keys: number[]) =>
    keys.map((id) => ({ ...row, id })),
  );
  const page = await hydrate(
    pageOfRows([
      hitRow(uuid),
      hitRow("foreign"),
      { Cells: [{} as never] },
      hitRow(uuid, "2"),
    ]),
    ids.map((x) => "{" + x.toUpperCase() + "}"),
    0,
    read,
  );
  expect(page).toMatchObject({ dropped: 2 });
  expect(page.hits).toHaveLength(2);
  expect(read.mock.calls[0][1]).toEqual([1, 2]);
});
it("rejects a completely malformed page without reads", async () => {
  const read = vi.fn();
  await expect(
    hydrate(pageOfRows([hitRow("foreign")]), ids, 0, read),
  ).rejects.toThrow("search.invalid");
  expect(read).not.toHaveBeenCalled();
});
it("distinguishes deleted rows from malformed search responses", async () => {
  expect(
    await hydrate(pageOfRows([hitRow(uuid)]), ids, 0, async () => []),
  ).toMatchObject({ hits: [], dropped: 1 });
});
it.each([40, 41])(
  "uses a sentinel when TotalRows is missing (%i)",
  async (n) => {
    const rows = Array.from({ length: n }, (_, i) =>
      hitRow(uuid, String(i + 1)),
    );
    const page = await hydrate(pageOfRows(rows), ids, 0, async () => []);
    expect(page.next?.start).toBe(n === 41 ? 40 : undefined);
  },
);
it("warns about file versioning independently of library permissions", async () => {
  const { probes } = await admin().schema();
  const meta = probes.find((p) => p.name === "BBFiles")!.meta!;
  meta.EnableVersioning = false;
  const report = assess(matrix, probes, "1.1");
  expect(report.ok).toBe(true);
  expect(report.issues).toContainEqual(
    expect.objectContaining({
      list: "BBFiles",
      severity: "warning",
      code: "history.disabled",
    }),
  );
  meta.EffectiveBasePermissions.Low = 1;
  expect(assess(matrix, probes, "1.1").ok).toBe(false);
});
