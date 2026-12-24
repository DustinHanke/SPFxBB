import { activity, Snapshot, Summary } from "../board/activity";
import type { Forum, SignalPage } from "../board/model";
import { answers } from "../board/Knowledge";
import { prefix, types } from "../board/CommunityHub";

export const modes = ["latest", "active", "questions", "knowledge"] as const;
export type Mode = typeof modes[number];
export function modeOf(value: unknown): Mode {
  return modes.find((mode) => mode === value) || "latest";
}
export function countOf(value: unknown): number {
  const count = Number(value);
  return Number.isInteger(count) ? Math.min(20, Math.max(1, count)) : 5;
}

// Only accept a page inside the current SharePoint web, with no URL credentials,
// query or fragment. The web part never uses this URL as a data endpoint.
export function boardPage(value: string, web: string): string | undefined {
  try {
    const base = new URL(web);
    const raw = value.trim();
    if (!raw || !/^(https:\/\/|\/(?!\/))/i.test(raw) || /\\|%2f|%5c|%25|%00/i.test(raw)) return;
    const url = new URL(raw, base);
    const root = decodeURIComponent(base.pathname).replace(/\/$/, "") + "/SitePages/";
    const path = decodeURIComponent(url.pathname);
    if (url.protocol !== "https:" || url.origin !== base.origin ||
      url.username || url.password || url.search || url.hash ||
      !path.toLowerCase().startsWith(root.toLowerCase()) ||
      !/^[^/]+\.aspx$/i.test(path.slice(root.length))) return;
    return url.href;
  } catch { return; }
}
export interface Highlight {
  topic: Summary;
  last: Summary;
  replies: number;
  forum: Forum;
}
export interface HighlightsResult {
  rows: Highlight[];
  partial: boolean;
  statusUnknown: boolean;
}
export function highlights(
  snapshot: Snapshot, forums: Forum[], mode: Mode, count: number,
  controls?: SignalPage, forumId = 0,
): HighlightsResult {
  const catalog = new Map(forums.filter(f => !forumId || f.id === forumId).map((forum) => [forum.id, forum]));
  const stats = activity(snapshot).threads;
  const statusUnknown = mode === "questions" && (!controls || controls.partial);
  const partial = snapshot.partial || statusUnknown || (mode === "knowledge" && (!controls || controls.partial));
  if (statusUnknown) return { rows: [], partial, statusUnknown };
  const solved = (mode === "questions" || mode === "knowledge") && controls ? answers(controls) : new Map<number, number>();
  const rows: Highlight[] = [];
  for (const topic of snapshot.topics) {
    const forum = catalog.get(topic.parent);
    const stat = stats.get(topic.id);
    if (!forum || !stat) continue;
    if (mode === "questions" && (prefix(topic.title) !== types[1] || solved.has(topic.id))) continue;
    if (mode === "knowledge" && prefix(topic.title) !== types[3] && !solved.has(topic.id)) continue;
    rows.push({ topic, last: stat.last, forum, replies: stat.posts - 1 });
  }
  rows.sort((a, b) =>
    (mode === "active" ? b.replies - a.replies : 0) ||
    b.last.created.localeCompare(a.last.created) || b.topic.id - a.topic.id);
  return { rows: rows.slice(0, countOf(count)), partial, statusUnknown };
}
