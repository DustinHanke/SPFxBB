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
  admin: boolean;
}
export interface Repository {
  scan(cursor?: Cursor): Promise<SearchPage>;
  topics(ids: number[]): Promise<Entry[]>;
  signals(topic: number, control: boolean): Promise<SignalPage>;
  signal(
    topic: number,
    target: string,
    value: string,
    previous?: Signal,
  ): Promise<void>;
  addForum(category: string, title: string, description: string): Promise<void>;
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

export interface Hit {
  topic: Entry;
  reply?: Entry;
}
export interface Cursor {
  topics: number;
  posts: number;
}
export interface SearchPage {
  hits: Hit[];
  next?: Cursor;
}
export const chunk = 40;
export function match(
  hit: Hit,
  query: string,
  forum: number,
  author: string,
  since: string,
): boolean {
  const item = hit.reply || hit.topic;
  const words = query.trim().toLowerCase().split(/\s+/);
  const content = (
    item.title +
    " " +
    item.body +
    " " +
    item.author
  ).toLowerCase();
  return (
    (!forum || forum === hit.topic.parent) &&
    item.author.toLowerCase().indexOf(author.trim().toLowerCase()) !== -1 &&
    (!since || item.created.slice(0, 10) >= since) &&
    words.every((word) => content.indexOf(word) !== -1)
  );
}
export interface Signal {
  topic: number;
  id: number;
  user: number;
  target: string;
  value: string;
  version: string;
}
export interface SignalPage {
  rows: Signal[];
  partial: boolean;
}
export const reactions = ["like", "thanks", "idea"];
export function validSignal(
  control: boolean,
  target: string,
  value: string,
): void {
  if (
    control
      ? !(target === "pin" || target === "answer") || !/^\d+$/.test(value)
      : !/^(topics|posts):[1-9]\d*$/.test(target) ||
        (value !== "" && reactions.indexOf(value) < 0)
  )
    throw new Error("Invalid signal");
}
export function latest(rows: Signal[]): Signal[] {
  const result = new Map<string, Signal>();
  rows.forEach((row) => {
    const key = row.target + ":" + row.user;
    if ((result.get(key)?.id || 0) < row.id) result.set(key, row);
  });
  return Array.from(result.values()).filter((r) => !!r.value);
}
