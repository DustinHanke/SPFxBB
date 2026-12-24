export interface Forum {
  id: number;
  title: string;
  category: string;
  description: string;
}
export interface Entry {
  id: number;
  parent: number;
  title: string;
  body: string;
  author: string;
  owner: number;
  created: string;
  modified: string;
  version: string;
}
export interface Page {
  entries: Entry[];
  next?: number;
}
export type Kind = "topics" | "posts";
export interface BoardData {
  forums: Forum[];
  user: number;
  name: string;
  write: boolean;
  edit: boolean;
}
export interface Repository {
  readonly scope: string;
  snapshot(): Promise<import("./activity").Snapshot>;
  open(): Promise<BoardData>;
  page(kind: Kind, parent: number, after?: number): Promise<Page>;
  topic(id: number): Promise<Entry>;
  create(
    kind: Kind,
    parent: number,
    body: string,
    title?: string,
  ): Promise<number>;
  update(kind: Kind, item: Entry, body: string): Promise<void>;
}
export const size = 10;
export function clean(value: string, max = 10000): string {
  const s = value.trim();
  if (!s || s.length > max) throw new Error("Invalid length");
  return s;
}
export function pageOf(rows: Entry[]): Page {
  return {
    entries: rows.slice(0, size),
    next: rows.length > size ? rows[size - 1].id : undefined,
  };
}
