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
function entry(r: Row): Entry {
  return {
    id: r.Id,
    parent: r.BBParentId,
    title: r.Title,
    body: r.BBText,
    author: r.Author.Title,
    owner: r.Author.Id,
    created: r.Created,
    modified: r.Modified,
    version: r["@odata.etag"] || r["odata.etag"] || "",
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
  public async snapshot(): Promise<Snapshot> {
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
  ): Promise<T> {
    const headers: Record<string, string> = {
      Accept: "application/json;odata.metadata=minimal",
    };
    if (data) headers["Content-Type"] = "application/json;odata.metadata=none";
    if (version) {
      headers["IF-MATCH"] = version;
      headers["X-HTTP-Method"] = "MERGE";
    }
    const result = await this.client.fetch(
      this.url + "/_api/web/" + path,
      this.config,
      {
        method: data ? "POST" : "GET",
        headers,
        body: data ? JSON.stringify(data) : undefined,
      },
    );
    if (!result.ok) throw new Error(String(result.status));
    return result.status === 204 ? (undefined as T) : await result.json();
  }
  public async open(): Promise<BoardData> {
    const rights = (name: string): Promise<number> =>
      this.request<{ EffectiveBasePermissions: { Low: string } }>(
        list(name) + "?$select=EffectiveBasePermissions",
      ).then((x) => Number(x.EffectiveBasePermissions.Low));
    const [me, forums, t, p] = await Promise.all([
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
    ]);
    if (forums.value.length > 100) throw new Error("Catalog limit");
    return {
      user: me.Id,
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
    return pageOf(rows.value.map(entry));
  }
  public async topic(id: number): Promise<Entry> {
    return entry(
      await this.request<Row>(
        list(lists.topics) + "/items(" + key(id) + ")?" + fields,
      ),
    );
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
    if (!item.version || item.version === "*") throw new Error("412");
    await this.request(
      list(lists[kind]) + "/items(" + key(item.id) + ")",
      { BBText: clean(body) },
      item.version,
    );
  }
}
