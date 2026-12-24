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
    ok: true, status: 200, json: async () => body,
    headers: new Headers({ ETag: tag }),
  };
}

afterEach(() => {
  cleanup();
  history.replaceState(null, "", "/");
  localStorage.clear();
});

it.each(["", "  ", "*", " * "])("refuses version %j without any request", async version => {
  const fetch = vi.fn();
  const item = await new MockRepository().topic(1);
  await expect(repository(fetch).update("posts", { ...item, version }, "changed"))
    .rejects.toThrow("Missing ETag");
  expect(fetch).not.toHaveBeenCalled();
});

it.each(["@odata.etag", "odata.etag", "header"])("uses the original %s on edit", async source => {
  const row = { Id: 2, Author: { Id: 1, Title: "Member" } };
  const fetch = vi.fn()
    .mockResolvedValueOnce(response(
      source === "header" ? row : { ...row, [source]: '"7"' },
      source === "header" ? '"7"' : '"8"',
    ))
    .mockResolvedValueOnce({ ok: true, status: 204 });
  const api = repository(fetch);
  const item = await api.topic(2);
  await api.update("topics", item, "changed");
  expect(fetch).toHaveBeenCalledTimes(2);
  expect(fetch.mock.calls[1][2].headers["IF-MATCH"]).toBe('"7"');
});

it("never substitutes a collection ETag for a missing reply version", async () => {
  const fetch = vi.fn().mockResolvedValue(response({
    value: [{ Id: 2, Author: { Id: 1, Title: "Member" } }],
  }, '"7"'));
  const api = repository(fetch);
  const reply = (await api.page("posts", 1)).entries[0];
  await expect(api.update("posts", reply, "changed")).rejects.toThrow("Missing ETag");
  expect(fetch).toHaveBeenCalledTimes(1);
});

for (const german of [false, true]) {
  const lang = german ? "de" : "en";
  it("explains the catalog limit in " + lang, async () => {
    const repo = new MockRepository();
    vi.spyOn(repo, "open").mockRejectedValue(new Error("Catalog limit"));
    render(<Board repo={repo} german={german} />);
    expect((await screen.findByRole("alert")).textContent)
      .toContain(german ? "mehr als 100 Foren" : "limit of 100 forums");
  });

  it("distinguishes a missing version from a conflict in " + lang, async () => {
    const repo = new MockRepository();
    const id = await repo.create("topics", 1, "Original", "Topic");
    history.replaceState(null, "", "#bb/1/" + id);
    vi.spyOn(repo, "update").mockRejectedValue(new Error("Missing ETag"));
    render(<Board repo={repo} german={german} />);
    fireEvent.click(await screen.findByRole("button", { name: german ? "Bearbeiten" : "Edit" }));
    const draft = screen.getByLabelText(german ? "Nachricht" : "Message") as HTMLTextAreaElement;
    fireEvent.change(draft, { target: { value: "Keep me" } });
    fireEvent.click(screen.getByRole("button", { name: german ? "Speichern" : "Save" }));
    expect((await screen.findByRole("alert")).textContent)
      .toContain(german ? "keine gültige Version" : "no usable version");
    expect(draft.value).toBe("Keep me");
  });
}

it("shares only overlapping reads within a repository instance", async () => {
  const fetch = vi.fn().mockResolvedValue(response({ value: [] }));
  const api = repository(fetch);
  const [a, b] = await Promise.all([api.snapshot(), api.snapshot()]);
  expect(a).toBe(b);
  expect(fetch).toHaveBeenCalledTimes(2);
  await api.snapshot();
  expect(fetch).toHaveBeenCalledTimes(4);
  await Promise.all([api.snapshot(), repository(fetch).snapshot()]);
  expect(fetch).toHaveBeenCalledTimes(8);
});

it("releases a failed snapshot so a later request can succeed", async () => {
  const fetch = vi.fn()
    .mockRejectedValueOnce(new Error("offline"))
    .mockResolvedValue(response({ value: [] }));
  const api = repository(fetch);
  const results = await Promise.allSettled([api.snapshot(), api.snapshot()]);
  expect(results.map(x => x.status)).toEqual(["rejected", "rejected"]);
  expect(fetch).toHaveBeenCalledTimes(2);
  await expect(api.snapshot()).resolves.toEqual({ topics: [], posts: [], partial: false });
  expect(fetch).toHaveBeenCalledTimes(4);
});

it.each(["@odata.nextLink","odata.nextLink"])("marks a paginated controls response incomplete (%s)", async key => {
  const fetch = vi.fn().mockResolvedValue(response({value:[],[key]:"next"}));
  await expect(repository(fetch).signals(0,true)).resolves.toEqual({rows:[],partial:true});
});
