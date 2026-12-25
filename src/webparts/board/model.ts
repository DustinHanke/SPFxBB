import { parsePublication } from "./PublicationModel";
import type { HistoryWindow } from "./HistoryWindow";
import type { PublicProfileData, PublicProfileRecord } from "./PublicProfile";
import type { DirectoryProfileData } from "./DirectoryProfile";
import type { PersonalState, PersonalRecord } from "./PersonalState";
export interface Forum {
  id: number;
  title: string;
  category: string;
  description: string;
}
export type ForumRevision = Forum & { version: string };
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
  canDiagnose(): Promise<boolean>;
  schema(): Promise<import("./schema").SchemaReport>;
  protection(kind: Kind): Promise<Protection>;
  versions(kind: Kind, id: number): Promise<HistoryPage>;
  search(text: string, cursor?: Cursor): Promise<SearchResult>;
  report(topic: number, reply: number, reason: string): Promise<void>;
  reports(before?: number): Promise<ReportPage>;
  resolve(report: Report, disposition?: ReportDisposition): Promise<void>;
  upload(file: File): Promise<string>;
  download?(name: string): Promise<Blob>;
  previewImage?(href:string):Promise<Blob>;

  scan(cursor?: Cursor): Promise<SearchPage>;
  posts(ids: number[]): Promise<Entry[]>;
  topics(ids: number[]): Promise<Entry[]>;
  signals(topic: number, control: boolean): Promise<SignalPage>;
  signal(
    topic: number,
    target: string,
    value: string,
    previous?: Signal,
  ): Promise<void>;
  addForum(category: string, title: string, description: string): Promise<void>;
  forum(id: number): Promise<ForumRevision>;
  updateForum(forum: ForumRevision, category: string, title: string, description: string): Promise<void>;
  readonly scope: string;
  snapshot(): Promise<import("./activity").Snapshot>;
  historyWindow(signal?:AbortSignal,includeReactions?:boolean):Promise<HistoryWindow>;
  open(): Promise<BoardData>;
  page(kind: Kind, parent: number, after?: number): Promise<Page>;
  topic(id: number): Promise<Entry>;
  create(
    kind: Kind,
    parent: number,
    body: string,
    title?: string,
    requestId?: string,
    requireProtection?: boolean,
  ): Promise<number>;
  update(kind: Kind, item: Entry, body: string): Promise<void>;
  moveTopic(item: Entry, destination: number): Promise<void>;
  renameTopic(item: Entry, displayTitle: string): Promise<void>;
  personalState(): Promise<PersonalRecord|null>;
  directoryProfile(user:number): Promise<DirectoryProfileData>;
  publicProfile(user:number):Promise<PublicProfileRecord|null>;
  savePublicProfile(profile:PublicProfileData,previous:PublicProfileRecord|null):Promise<void>;
  savePersonalState(state: PersonalState, previous: PersonalRecord|null): Promise<void>;
}
export const size = 10;
export function clean(value: string, max = 10000): string {
  const s = value.trim();
  if (!s || s.length > max) throw new Error("Invalid length");
  return s;
}
// A title rename preserves an existing poll/question/guide type prefix.
export function renamedTopicTitle(old:string,display:string):string{
 const type=/^(?:\[Q\] |\[Guide\] |\[Poll\] )/.exec(old)?.[0]||"";
 return type+clean(display,180-type.length);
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
  start?: number;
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
  created?:string;
  modified?:string;
  author?:string;
}
export interface SignalPage {
  rows: Signal[];
  partial: boolean;
}
export const reactions = ["like", "thanks", "idea"];
export function controlTarget(target: string): boolean {
  return target === "pin" || target === "answer" || target === "review" || target === "announce" || target === "related" || target === "archive" || target === "discussion" || target === "publication";
}
export function validSignal(control: boolean, target: string, value: string): void {
  if (
    control !== controlTarget(target) ||
    (control
      ? target === "review"
        ? !/^(?:0|v1:\d{4}-\d{2}-\d{2}:[a-f0-9]{64})$/.test(value)
        : target === "publication" ? !parsePublication(value) : target === "discussion" ? !(value==="0"||value==="resolved"||/^duplicate:[1-9]\d*$/.test(value)&&Number.isSafeInteger(Number(value.slice(10)))) : (target === "announce" || target === "archive") ? !/^[01]$/.test(value) : target === "related" ? !(value==="0"||/^[1-9]\d*(?:,[1-9]\d*){0,4}$/.test(value)&&new Set(value.split(",")).size===value.split(",").length&&value.split(",").every(x=>Number.isSafeInteger(Number(x)))) : !/^\d+$/.test(value)
      : /^helpful:[1-9]\d*:[a-f0-9]{64}$/.test(target)
        ? !["yes","no",""].some(x=>x===value)
        : /^choice:[1-9]\d*:[a-f0-9]{64}$/.test(target)
        ? !(value===""||/^[1-6](?:,[1-6]){0,5}$/.test(value)&&new Set(value.split(",")).size===value.split(",").length)
        : /^poll:[1-9]\d*$/.test(target)
        ? !["yes", "no", "abstain", ""].some(x => x === value)
        : !/^(topics|posts):[1-9]\d*$/.test(target) ||
          (value !== "" && reactions.indexOf(value) < 0))
  ) throw new Error("Invalid signal");
}
export function latest(rows: Signal[]): Signal[] {
  const result = new Map<string, Signal>();
  rows.forEach((row) => {
    const key = row.target + ":" + row.user;
    if ((result.get(key)?.id || 0) < row.id) result.set(key, row);
  });
  return Array.from(result.values()).filter((r) => !!r.value);
}
export type ReportDisposition = "reviewed" | "dismissed" | "actioned" | "reopen";
export interface Report {
  id: number;
  topic: number;
  reply: number;
  reason: string;
  author: string;
  created: string;
  version: string;
  closed: boolean;
  disposition?: Exclude<ReportDisposition,"reopen">;
}
export interface ReportPage {
  rows: Report[];
  next?: number;
}
export async function attachmentName(file: File): Promise<string> {
  const type = file.name.split(".").pop()?.toLowerCase() || "";
  const signatures: Record<string, number[]> = {
    pdf: [37, 80, 68, 70, 45],
    png: [137, 80, 78, 71, 13, 10, 26, 10],
    jpg: [255, 216, 255],
    jpeg: [255, 216, 255],
  };
  const signature = signatures[type];
  if (
    !Array.isArray(signature) ||
    file.size > 5 * 1024 * 1024 ||
    file.size < signature.length
  )
    throw new Error("Unsupported file");
  const bytes = new Uint8Array(await file.slice(0, 8).arrayBuffer());
  if (!signature.every((v, i) => bytes[i] === v))
    throw new Error("Invalid header");
  return (
    Array.from(crypto.getRandomValues(new Uint32Array(4)))
      .map((n) => ("00000000" + n.toString(16)).slice(-8))
      .join("") +
    "." +
    type
  );
}
export interface Revision {
  label: string;
  modified: string;
  editor: string;
  text: string;
  title?:string;
  parent?:number;
}
export interface HistoryPage {
  rows: Revision[];
  more: boolean;
}
export type SearchResult = SearchPage &
  (
    | { source: "search"; total?: number; dropped: number }
    | { source: "fallback"; reason: string }
  );
export type Protection =
  | "enabled"
  | "legacy"
  | "unknown"
  | "denied"
  | "invalid";
