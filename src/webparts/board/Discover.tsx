import { explain } from "./errors";
import * as React from "react";
import {
  Repository,
  BoardData,
  Entry,
  chunk,
  match,
  SearchResult,
  Cursor,
  Signal,
} from "./model";
import { Translate } from "./Editor";
import { Snapshot, marker } from "./activity";
import css from "./Board.module.scss";
const { useState, useEffect } = React;
export interface Context {
  repo: Repository;
  data: BoardData;
  t: Translate;
  stamp: (date: string) => string;
}
export function Search({ repo, data, t, stamp }: Context): React.ReactElement {
  const [query, setQuery] = useState(""),
    [author, setAuthor] = useState(""),
    [since, setSince] = useState(""),
    [forum, setForum] = useState(0);
  const [page, set] = useState<SearchResult>(),
    [busy, wait] = useState(false),
    [error, fail] = useState("");
  const [history, save] = useState<(Cursor | undefined)[]>([]);
  async function load(
    stack: (Cursor | undefined)[],
    direct = page?.source === "fallback",
    newSearch = false,
  ): Promise<void> {
    wait(true);
    fail("");
    try {
      const result = await repo.search(
        direct ? "" : query,
        stack[stack.length - 1],
      );
      set(
        direct &&
          page?.source === "fallback" &&
          result.source === "fallback" &&
          !newSearch
          ? { ...result, reason: page.reason }
          : result,
      );
      // Index offsets and list cursors cannot be mixed in one page stack.
      save(result.source === "fallback" && !direct ? [undefined] : stack);
    } catch (e) {
      set(undefined);
      fail(explain(e as Error, t));
    } finally {
      wait(false);
    }
  }
  const hits =
    page?.hits.filter(
      (hit) =>
        match(
          hit,
          page.source === "search" ? "" : query,
          forum,
          author,
          since,
        ) && data.forums.some((x) => x.id === hit.topic.parent),
    ) || [];
  hits.sort((a, b) =>
    (b.reply || b.topic).created.localeCompare((a.reply || a.topic).created),
  );
  return (
    <>
      <h2>{t("Search discussions", "Diskussionen suchen")}</h2>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void load([undefined], false, true);
        }}
      >
        <label>
          {t("Title, message or author", "Titel, Text oder Autor")}
          <input
            type="search"
            maxLength={150}
            value={query}
            disabled={busy}
            onChange={(e) => {
              set(undefined);
              setQuery(e.target.value);
            }}
          />
        </label>
        <div className={css.filters}>
          <label>
            Forum
            <select
              value={forum}
              onChange={(e) => setForum(Number(e.target.value))}
            >
              <option value={0}>{t("All forums", "Alle Foren")}</option>
              {data.forums.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.title}
                </option>
              ))}
            </select>
          </label>
          <label>
            {t("Author", "Autor")}
            <input value={author} onChange={(e) => setAuthor(e.target.value)} />
          </label>
          <label>
            {t("Since (UTC)", "Seit (UTC)")}
            <input
              type="date"
              value={since}
              onChange={(e) => setSince(e.target.value)}
            />
          </label>
          <button disabled={busy} className={css.primary}>
            {t("Find posts", "Beiträge suchen")}
          </button>
        </div>
        <small>
          {t(
            "Filters apply to the current results page.",
            "Filter gelten für die aktuelle Ergebnisseite.",
          )}
        </small>
      </form>
      {error && <p role="alert">{error}</p>}
      {page?.source === "search" && page.dropped > 0 && (
        <p role="status">
          {t(
            "Some search results are unavailable.",
            "Einige Suchergebnisse sind nicht verfügbar.",
          )}
        </p>
      )}
      {page?.source === "search" && (
        <p>
          {t(
            "New posts may not be indexed yet.",
            "Neue Beiträge sind eventuell noch nicht indexiert.",
          )}{" "}
          <button disabled={busy} onClick={() => load([undefined], true, true)}>
            {t("Search lists directly", "Listen direkt durchsuchen")}
          </button>
        </p>
      )}
      {page?.source === "fallback" && (
        <p>
          {t("Limited search", "Eingeschränkte Suche")} ·{" "}
          {page.reason === "offline"
            ? "Demo"
            : page.reason === "direct"
              ? t("Direct list search", "Direkte Listensuche")
              : explain(Error(page.reason), t)}{" "}
          ·{" "}
          {t(
            "Up to 40 topics and 40 replies per page.",
            "Bis zu 40 Themen und 40 Antworten pro Seite.",
          )}
        </p>
      )}
      {busy && <p role="status">{t("Searching…", "Suche läuft…")}</p>}
      {page && (
        <section>
          <h3 aria-live="polite">
            {t("Page", "Seite")} {history.length} · {hits.length}{" "}
            {t("results", "Treffer")}
          </h3>
          {hits.map(({ topic, reply }) => {
            const row = reply || topic;
            const pos = row.body
              .toLowerCase()
              .indexOf(query.trim().toLowerCase().split(/\s+/)[0]);
            const start = Math.max(0, pos - 60);
            return (
              <a
                className={css.row}
                key={(reply ? "r" : "t") + row.id}
                href={
                  "#bb/" +
                  topic.parent +
                  "/" +
                  topic.id +
                  (reply ? "/" + (reply.id - 1) : "")
                }
              >
                <div>
                  <strong>{topic.title}</strong>
                  <span>
                    {row.author} · {stamp(row.created)}
                  </span>
                  <div>
                    {start ? "…" : ""}
                    {row.body.slice(start, start + 220)}
                    {row.body.length > start + 220 ? "…" : ""}
                  </div>
                </div>
              </a>
            );
          })}
          <footer>
            {history.length > 1 && (
              <button
                disabled={busy}
                onClick={() => load(history.slice(0, -1))}
              >
                {page.source === "search"
                  ? t("Previous results", "Vorherige Treffer")
                  : t("Newer", "Neuere")}
              </button>
            )}
            {page.next && (
              <button
                disabled={busy}
                onClick={() => load(history.concat(page.next))}
              >
                {page.source === "search"
                  ? t("Next results", "Weitere Treffer")
                  : t("Search older posts", "Ältere Beiträge durchsuchen")}
              </button>
            )}
          </footer>
        </section>
      )}
    </>
  );
}
export type Collection = "saved" | "watch";
export function collection(ctx: Context, kind: Collection): number[] {
  try {
    const ids = JSON.parse(localStorage.getItem(storageKey(ctx, kind)) || "[]");
    return Array.isArray(ids)
      ? ids.filter((id) => Number.isSafeInteger(id) && id > 0).slice(0, chunk)
      : [];
  } catch {
    return [];
  }
}
function storageKey(ctx: Context, kind: Collection): string {
  return ["spfxbb", ctx.repo.scope, ctx.data.user, kind].join(":");
}
export function Toggle({
  ctx,
  id,
  kind,
  changed,
}: {
  ctx: Context;
  id: number;
  kind: Collection;
  changed: () => void;
}): React.ReactElement {
  const [error, set] = useState(false),
    ids = collection(ctx, kind),
    on = ids.indexOf(id) !== -1,
    t = ctx.t;
  return (
    <>
      <button
        type="button"
        aria-pressed={on}
        onClick={() => {
          try {
            if (!on && ids.length >= chunk) throw new Error("limit");
            localStorage.setItem(
              storageKey(ctx, kind),
              JSON.stringify(on ? ids.filter((x) => x !== id) : [id, ...ids]),
            );
            set(false);
            changed();
          } catch {
            set(true);
          }
        }}
      >
        {kind === "saved"
          ? on
            ? t("★ Saved", "★ Gemerkt")
            : t("☆ Save topic", "☆ Merken")
          : on
            ? t("Following", "Abonniert")
            : t("Follow", "Abonnieren")}
      </button>
      {error && (
        <small role="alert">
          {t(
            "Check browser storage and the 40-topic limit.",
            "Browserspeicher und Limit von 40 Themen prüfen.",
          )}
        </small>
      )}
    </>
  );
}
export function notifications(ctx: Context, snapshot?: Snapshot): number[] {
  const ids = collection(ctx, "watch");
  if (!snapshot) return [];
  return ids.filter((id) => {
    try {
      const last = Number(
        localStorage.getItem(marker(ctx.repo.scope, ctx.data.user, id)),
      );
      return snapshot.posts.some(
        (p) => p.parent === id && p.id > last && p.owner !== ctx.data.user,
      );
    } catch {
      return false;
    }
  });
}
export function Personal({
  ctx,
  kind,
  snapshot,
  changed,
}: {
  ctx: Context;
  kind: Collection;
  snapshot?: Snapshot;
  changed: () => void;
}): React.ReactElement {
  const { repo, t, data } = ctx;
  const ids = collection(ctx, kind);
  const pending = notifications(ctx, snapshot);
  const [items, set] = useState<Entry[]>(),
    [failed, fail] = useState(false);
  const key = ids.join(",");
  useEffect(() => {
    let active = true;
    fail(false);
    repo
      .topics(ids)
      .then((rows) => {
        if (active) set(rows);
      })
      .catch(() => {
        if (active) fail(true);
      });
    return () => {
      active = false;
    };
  }, [repo, key]);
  return (
    <section>
      <h3>
        {kind === "saved"
          ? t("Saved topics", "Favoriten")
          : t("Following", "Abonnements")}
      </h3>
      <p>
        {t("Stored in this browser.", "In diesem Browser gespeichert.")}{" "}
        {kind === "watch" &&
          t(
            "New replies are checked when opening this page.",
            "Beim Öffnen dieser Seite wird nach neuen Antworten gesucht.",
          )}
      </p>
      {kind === "watch" && snapshot?.partial && (
        <p>
          {t(
            "Only the latest 200 replies are checked.",
            "Nur die letzten 200 Antworten werden geprüft.",
          )}
        </p>
      )}
      {failed ? (
        <p role="alert">
          {t("Could not load topics.", "Themen konnten nicht geladen werden.")}
        </p>
      ) : !items ? (
        <p role="status">…</p>
      ) : !ids.length ? (
        <p>
          {t(
            "Open a discussion to add it here.",
            "Öffne eine Diskussion, um sie hier hinzuzufügen.",
          )}
        </p>
      ) : (
        ids.map((id) => {
          const topic = items.find(
            (r) => r.id === id && data.forums.some((x) => x.id === r.parent),
          );
          return (
            <div key={id} className={css.personal}>
              {topic ? (
                <a href={"#bb/" + topic.parent + "/" + id}>
                  {topic.title}{" "}
                  {pending.indexOf(id) >= 0 &&
                    t("· New replies", "· Neue Antworten")}
                </a>
              ) : (
                <span>{t("Unavailable", "Nicht verfügbar")}</span>
              )}
              <Toggle ctx={ctx} id={id} kind={kind} changed={changed} />
            </div>
          );
        })
      )}
    </section>
  );
}
export function controls(rows: Signal[], target: string): Signal | undefined {
  return rows.find((r) => r.target === target);
}
export function Pins({
  ctx,
  forum,
}: {
  ctx: Context;
  forum: number;
}): React.ReactElement | null {
  const [items, set] = useState<Entry[]>([]),
    [more, partial] = useState(false);
  const { repo, t } = ctx;
  useEffect(() => {
    let active = true;
    async function read(): Promise<void> {
      const res = await repo.signals(0, true);
      const newest = new Map<number, Signal>();
      res.rows.forEach((x) => {
        if (x.target === "pin" && !newest.has(x.topic)) newest.set(x.topic, x);
      });
      const ids = Array.from(newest.values())
        .filter((x) => x.value === "1")
        .map((x) => x.topic);
      const topics = await repo.topics(ids.slice(0, chunk));
      if (active) {
        set(topics.filter((x) => x.parent === forum));
        partial(res.partial || ids.length > chunk);
      }
    }
    read().catch(() => {
      if (active) partial(true);
    });
    return () => {
      active = false;
    };
  }, [repo, forum]);
  if (!items.length && !more) return null;
  return (
    <section>
      <h3>{t("Pinned", "Angeheftet")}</h3>
      {items.map((item) => (
        <a
          key={item.id}
          className={css.row}
          href={"#bb/" + forum + "/" + item.id}
        >
          {item.title}
        </a>
      ))}
      {more && (
        <p>
          {t(
            "Some pins may be unavailable.",
            "Einige angeheftete Themen sind möglicherweise nicht verfügbar.",
          )}
        </p>
      )}
    </section>
  );
}
export function Setup({ ctx }: { ctx: Context }): React.ReactElement {
  const { t, repo } = ctx;
  const [error, fail] = useState(false),
    [busy, wait] = useState(false);
  async function submit(e: React.FormEvent<HTMLFormElement>): Promise<void> {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    wait(true);
    fail(false);
    try {
      await repo.addForum(
        String(form.get("category")),
        String(form.get("title")),
        String(form.get("description")),
      );
      location.hash = "#bb";
    } catch {
      fail(true);
    } finally {
      wait(false);
    }
  }
  return (
    <form onSubmit={submit}>
      <h3>{t("Add forum", "Forum hinzufügen")}</h3>
      <label>
        {t("Category", "Kategorie")}
        <input name="category" list="bb-groups" required maxLength={80} />
      </label>
      <datalist id="bb-groups">
        {ctx.data.forums.map((f) => (
          <option key={f.id} value={f.category} />
        ))}
      </datalist>
      <label>
        {t("Forum name", "Forenname")}
        <input name="title" required maxLength={120} />
      </label>
      <label>
        {t("Description", "Beschreibung")}
        <textarea name="description" required maxLength={500} />
      </label>
      <button
        disabled={busy || ctx.data.forums.length >= 100}
        className={css.primary}
      >
        {t("Create forum", "Forum erstellen")}
      </button>
      {error && (
        <p role="alert">
          {t(
            "Check permissions and required fields.",
            "Rechte und Pflichtfelder prüfen.",
          )}
        </p>
      )}
    </form>
  );
}
