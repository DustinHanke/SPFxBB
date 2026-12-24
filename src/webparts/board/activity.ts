import type { Entry } from "./model";
export type Summary = Pick<
  Entry,
  "id" | "parent" | "created" | "author" | "owner" | "title"
>;
export interface Snapshot {
  topics: Summary[];
  posts: Summary[];
  partial: boolean;
}
export const limit = 200;
export interface Stat {
  topics: number;
  posts: number;
  last: Summary;
  topic: Summary;
}
export function activity(data: Snapshot) {
  const forums = new Map<number, Stat>(),
    threads = new Map<number, Stat>();
  const topics = new Map<number, Summary>();
  function record(
    map: Map<number, Stat>,
    key: number,
    topic: Summary,
    item: Summary,
  ): void {
    const prev = map.get(key);
    const isLatest = !prev || item.created >= prev.last.created;
    map.set(key, {
      topics: (prev?.topics || 0) + (topic === item ? 1 : 0),
      posts: (prev?.posts || 0) + 1,
      last: isLatest ? item : prev.last,
      topic: isLatest ? topic : prev.topic,
    });
  }
  data.topics.forEach((t) => {
    topics.set(t.id, t);
    record(forums, t.parent, t, t);
    record(threads, t.id, t, t);
  });
  data.posts.forEach((p) => {
    const t = topics.get(p.parent);
    if (t) {
      record(forums, t.parent, t, p);
      record(threads, t.id, t, p);
    }
  });
  return { forums, threads };
}
export function marker(scope: string, user: number, topic: number): string {
  return ["spfxbb.seen", scope, user, topic].join(":");
}
export function remember(key: string, reply: number): void {
  try {
    localStorage.setItem(
      key,
      String(Math.max(reply, Number(localStorage.getItem(key)) || 0)),
    );
  } catch {
    /* optional device preference */
  }
}
export function unread(key: string, stat: Stat): boolean {
  try {
    const saved = localStorage.getItem(key);
    return (
      saved === null ||
      (stat.last !== stat.topic && stat.last.id > Number(saved))
    );
  } catch {
    return false;
  }
}
