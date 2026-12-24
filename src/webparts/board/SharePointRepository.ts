import { attachmentName, Report, ReportPage } from "./model";
import {
  Cursor,
  SearchPage,
  chunk,
  Hit,
  Signal,
  SignalPage,
  validSignal,
} from "./model";
import { Snapshot, limit, Summary } from "./activity";
import type { SPHttpClient } from "@microsoft/sp-http";
import {
  BoardData,
  clean,
  Entry,
  Kind,
  Page,
  pageOf,
  Repository,
  size,
} from "./model";

interface Row {
  Id: number;
  Title: string;
  BBParentId: number;
  BBText: string;
  Author: { Id: number; Title: string };
  Created: string;
  Modified: string;
  "@odata.etag"?: string;
  "odata.etag"?: string;
}
function entry(r: Row, headerETag = ""): Entry {
  return {
    id: r.Id,
    parent: r.BBParentId,
    title: r.Title,
    body: r.BBText,
    author: r.Author.Title,
    owner: r.Author.Id,
    created: r.Created,
    modified: r.Modified,
    version: r["@odata.etag"] || r["odata.etag"] || headerETag,
  };
}
const fields =
  "$select=Id,Title,BBParentId,BBText,Created,Modified,Author/Id,Author/Title&$expand=Author";
const lists = { topics: "BBTopics", posts: "BBPosts" };
function list(title: string): string {
  return "lists/getbytitle('" + title + "')";
}
function key(id: number): number {
  if (!Number.isSafeInteger(id) || id < 1) throw new Error("Invalid ID");
  return id;
}
export class SharePointRepository implements Repository {
  public get scope(): string {
    return this.url;
  }
  private pendingSnapshot?: Promise<Snapshot>;

  public async snapshot(): Promise<Snapshot> {
    if (this.pendingSnapshot) return this.pendingSnapshot;
    this.pendingSnapshot = this.loadSnapshot();
    try {
      return await this.pendingSnapshot;
    } finally {
      this.pendingSnapshot = undefined;
    }
  }

  private async loadSnapshot(): Promise<Snapshot> {
    const read = async (
      kind: Kind,
    ): Promise<{ items: Summary[]; partial: boolean }> => {
      const result = await this.request<{
        value: Row[];
        "@odata.nextLink"?: string;
        "odata.nextLink"?: string;
      }>(
        list(lists[kind]) +
          "/items?$select=Id,Title,BBParentId,Created,Author/Id,Author/Title&$expand=Author&$orderby=Id desc&$top=" +
          (limit + 1),
      );
      return {
        partial:
          result.value.length > limit ||
          !!result["@odata.nextLink"] ||
          !!result["odata.nextLink"],
        items: result.value
          .slice(0, limit)
          .reverse()
          .map((r) => ({
            id: r.Id,
            title: r.Title,
            parent: r.BBParentId,
            author: r.Author.Title,
            owner: r.Author.Id,
            created: r.Created,
          })),
      };
    };
    const [topics, posts] = await Promise.all([read("topics"), read("posts")]);
    return {
      topics: topics.items,
      posts: posts.items,
      partial: topics.partial || posts.partial,
    };
  }
  public constructor(
    private client: SPHttpClient,
    private url: string,
    private config: Parameters<SPHttpClient["fetch"]>[1],
  ) {}
  private async request<T>(
    path: string,
    data?: object,
    version?: string,
    onRead?: (headers: Headers) => void,
  ): Promise<T> {
    const headers: Record<string, string> = {
      Accept: "application/json;odata.metadata=minimal",
    };
    if (data) headers["Content-Type"] = "application/json;odata.metadata=none";
    if (version) {
      headers["IF-MATCH"] = version;
      headers["X-HTTP-Method"] = "MERGE";
    }
    for (let attempt = 0; ; attempt++) {
      const result = await this.client.fetch(
        this.url + "/_api/web/" + path,
        this.config,
        {
          method: data ? "POST" : "GET",
          headers,
          body: data ? JSON.stringify(data) : undefined,
        },
      );
      if (
        !data &&
        attempt < 2 &&
        (result.status === 429 || result.status === 503)
      ) {
        const delay = Number(result.headers.get("Retry-After") || 2 ** attempt);
        if (Number.isFinite(delay) && delay >= 0 && delay <= 10) {
          await new Promise((resolve) => setTimeout(resolve, delay * 1000));
          continue;
        }
      }
      if (!result.ok) throw new Error(String(result.status));
      onRead?.(result.headers);
      return result.status === 204 ? (undefined as T) : await result.json();
    }
  }
  public async open(): Promise<BoardData> {
    const rights = (name: string): Promise<number> =>
      this.request<{ EffectiveBasePermissions: { Low: string } }>(
        list(name) + "?$select=EffectiveBasePermissions",
      ).then((x) => Number(x.EffectiveBasePermissions.Low));
    const [me, forums, t, p, a] = await Promise.all([
      this.request<{ Id: number; Title: string }>(
        "currentuser?$select=Id,Title",
      ),
      this.request<{
        value: {
          Id: number;
          Title: string;
          BBCategory: string;
          BBText: string;
        }[];
      }>(
        list("BBForums") +
          "/items?$select=Id,Title,BBCategory,BBText&$orderby=Id&$top=101",
      ),
      rights(lists.topics),
      rights(lists.posts),
      rights("BBForums"),
    ]);
    if (forums.value.length > 100) throw new Error("Catalog limit");
    return {
      user: me.Id,
      admin: !!(a & 2),
      name: me.Title,
      write: !!(t & p & 2),
      edit: !!(t & p & 4),
      forums: forums.value.map((r) => ({
        id: r.Id,
        title: r.Title,
        category: r.BBCategory,
        description: r.BBText,
      })),
    };
  }
  public async page(kind: Kind, parent: number, after?: number): Promise<Page> {
    const desc = kind === "topics";
    const cursor = after
      ? " and Id " + (desc ? "lt " : "gt ") + key(after)
      : "";
    const query =
      fields +
      "&$filter=BBParentId eq " +
      key(parent) +
      cursor +
      "&$orderby=Id " +
      (desc ? "desc" : "asc") +
      "&$top=" +
      (size + 1);
    const rows = await this.request<{ value: Row[] }>(
      list(lists[kind]) + "/items?" + query,
    );
    return pageOf(rows.value.map((row) => entry(row)));
  }
  public async topic(id: number): Promise<Entry> {
    // Only the original single-item response can supply an item ETag via HTTP.
    let headerETag = "";
    const row = await this.request<Row>(
      list(lists.topics) + "/items(" + key(id) + ")?" + fields,
      undefined,
      undefined,
      (headers) => { headerETag = headers?.get("ETag") || ""; },
    );
    return entry(row, headerETag);
  }
  public async create(
    kind: Kind,
    parent: number,
    body: string,
    title?: string,
  ): Promise<number> {
    const item = await this.request<{ Id: number }>(
      list(lists[kind]) + "/items",
      {
        Title: kind === "topics" ? clean(title || "", 180) : "Reply",
        BBText: clean(body),
        BBParentId: key(parent),
      },
    );
    return item.Id;
  }
  public async update(kind: Kind, item: Entry, body: string): Promise<void> {
    const version = item.version?.trim();
    if (!version || version === "*") throw new Error("Missing ETag");
    await this.request(
      list(lists[kind]) + "/items(" + key(item.id) + ")",
      { BBText: clean(body) },
      version,
    );
  }
  public async topics(ids: number[]): Promise<Entry[]> {
    if (!ids.length) return [];
    if (ids.length > chunk) throw new Error("Batch too large");
    const filter = ids.map((id) => "Id eq " + key(id)).join(" or ");
    const result = await this.request<{ value: Row[] }>(
      list(lists.topics) +
        "/items?" +
        fields +
        "&$filter=(" +
        filter +
        ")&$top=" +
        chunk,
    );
    return result.value.map((row) => entry(row));
  }
  public async scan(cursor?: Cursor): Promise<SearchPage> {
    const read = async (kind: Kind): Promise<Entry[]> => {
      const before = cursor?.[kind];
      if (before === 0) return [];
      const result = await this.request<{ value: Row[] }>(
        list(lists[kind]) +
          "/items?" +
          fields +
          (before ? "&$filter=Id lt " + key(before) : "") +
          "&$orderby=Id desc&$top=" +
          (chunk + 1),
      );
      return result.value.map((row) => entry(row));
    };
    const [topics, posts] = await Promise.all([read("topics"), read("posts")]);
    const index = new Map<number, Entry>();
    topics.forEach((row) => index.set(row.id, row));
    const missing = Array.from(
      new Set(
        posts
          .slice(0, chunk)
          .map((row) => row.parent)
          .filter((id) => Number.isSafeInteger(id) && id > 0 && !index.has(id)),
      ),
    );
    (await this.topics(missing)).forEach((row) => index.set(row.id, row));
    const hits: Hit[] = topics.slice(0, chunk).map((topic) => ({ topic }));
    posts.slice(0, chunk).forEach((reply) => {
      const topic = index.get(reply.parent);
      if (topic) hits.push({ topic, reply });
    });
    const next = {
      topics: topics.length > chunk ? topics[chunk - 1].id : 0,
      posts: posts.length > chunk ? posts[chunk - 1].id : 0,
    };
    return { hits, next: next.topics || next.posts ? next : undefined };
  }
  public async signals(topic: number, control: boolean): Promise<SignalPage> {
    const rows = await this.request<{ value: Row[] }>(
      list(control ? "BBControls" : "BBReactions") +
        "/items?$select=Id,Title,BBParentId,BBText,Author/Id&$expand=Author" +
        (topic ? "&$filter=BBParentId eq " + key(topic) : "") +
        "&$orderby=Id desc&$top=501",
    );
    return {
      partial: rows.value.length > 500,
      rows: rows.value.slice(0, 500).map((row) => ({
        topic: row.BBParentId,
        id: row.Id,
        user: row.Author.Id,
        target: row.Title,
        value: row.BBText === "-" ? "" : row.BBText || "",
        version: row["@odata.etag"] || row["odata.etag"] || "",
      })),
    };
  }
  public async signal(
    topic: number,
    target: string,
    value: string,
    previous?: Signal,
  ): Promise<void> {
    const control = target === "pin" || target === "answer";
    validSignal(control, target, value);
    const path = list(control ? "BBControls" : "BBReactions") + "/items";
    if (previous) {
      if (
        !previous.version ||
        previous.version === "*" ||
        previous.target !== target
      )
        throw new Error("412");
      await this.request(
        path + "(" + key(previous.id) + ")",
        { BBText: value || "-" },
        previous.version,
      );
    } else if (value) {
      await this.request(path, {
        Title: target,
        BBParentId: key(topic),
        BBText: value,
      });
    }
  }
  public async addForum(
    category: string,
    title: string,
    description: string,
  ): Promise<void> {
    await this.request(list("BBForums") + "/items", {
      Title: clean(title, 120),
      BBCategory: clean(category, 80),
      BBText: clean(description, 500),
    });
  }
  public async report(
    topic: number,
    reply: number,
    reason: string,
  ): Promise<void> {
    await this.request(list("BBReports") + "/items", {
      Title: "open:" + String(reply ? key(reply) : 0),
      BBParentId: key(topic),
      BBText: clean(reason, 500),
    });
  }
  public async reports(before?: number): Promise<ReportPage> {
    const { value } = await this.request<{ value: Row[] }>(
      list("BBReports") +
        "/items?" +
        fields +
        (before ? "&$filter=Id lt " + key(before) : "") +
        "&$orderby=Id desc&$top=21",
    );
    return {
      rows: value.slice(0, 20).map((row) => {
        const e = entry(row);
        const id = Number(e.title.split(":")[1]);
        return {
          id: e.id,
          topic: e.parent,
          reply: Number.isSafeInteger(id) && id > 0 ? id : 0,
          reason: e.body,
          author: e.author,
          created: e.created,
          version: e.version,
          closed: e.title.indexOf("closed:") === 0,
        };
      }),
      next: value.length > 20 ? value[19].Id : undefined,
    };
  }
  public async resolve(report: Report): Promise<void> {
    if (!report.version || report.version === "*") throw new Error("412");
    await this.request(
      list("BBReports") + "/items(" + key(report.id) + ")",
      { Title: "closed:" + report.reply },
      report.version,
    );
  }
  public async upload(file: File): Promise<string> {
    const name = await attachmentName(file);
    const base = this.url.replace(/\/$/, "");
    const response = await this.client.fetch(
      base +
        "/_api/web/lists/getbytitle('BBFiles')/RootFolder/Files/add(url='" +
        name +
        "',overwrite=false)",
      this.config,
      {
        method: "POST",
        headers: {
          Accept: "application/json;odata.metadata=minimal",
          "Content-Type": "application/octet-stream",
        },
        body: await file.arrayBuffer(),
      },
    );
    if (!response.ok) throw new Error(String(response.status));
    const result = await response.json();
    const url = new URL(result.ServerRelativeUrl, base);
    if (
      url.origin !== new URL(base).origin ||
      !url.pathname.endsWith("/" + name)
    )
      throw new Error("Unexpected upload response");
    return url.href.replace(/\(/g, "%28").replace(/\)/g, "%29");
  }
}
