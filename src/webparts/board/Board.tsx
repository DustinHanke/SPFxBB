import { Diagnostics } from "./Diagnostics";
import { PostHistory } from "./PostHistory";
import { Protection } from "./model";
import { explain } from "./errors";
import { Queue, Flag } from "./Reports";
import { FileSource, Upload } from "./Files";
import {
  Search,
  Toggle,
  Personal,
  notifications,
  Pins,
  Setup,
  Context,
} from "./Discover";
import { useCommunity } from "./Community";
import { Author } from "./Author";
import { Editor, Message } from "./Editor";
import { Stats } from "./Overview";
import { Snapshot, marker, remember } from "./activity";
import * as React from "react";
import { Button } from "@fluentui/react-button";
import { BoardData, Entry, Kind, Page, Repository, size } from "./model";
import css from "./Board.module.scss";
const { useState, useEffect } = React;
interface Props {
  repo: Repository;
  demo?: React.ReactNode;
  dark?: boolean;
  german: boolean;
}
interface Screen {
  data: BoardData;
  page: Page;
  topic?: Entry;
}
const home = "#bb";
const link = (forum: number, topic = 0, after = 0): string =>
  home +
  "/" +
  forum +
  (topic || after ? "/" + topic : "") +
  (after ? "/" + after : "");
function initials(name: string): string {
  return name
    .split(" ")
    .map((s) => s[0])
    .join("")
    .slice(0, 2);
}
export function Board(props: Props): React.ReactElement {
  const drafts = React.useRef(
    new Map<string, { title: string; body: string; requestId?: string }>(),
  );
  const [hash, setHash] = useState(location.hash);
  useEffect(() => {
    const change = (): void => setHash(location.hash);
    window.addEventListener("hashchange", change);
    return () => window.removeEventListener("hashchange", change);
  }, []);
  if (hash === "#bb/diagnostics") return <Diagnostics {...props} />;
  return <View {...props} key={hash} hash={hash} drafts={drafts.current} />;
}
function View({
  repo,
  demo,
  dark,
  german,
  hash,
  drafts,
}: Props & {
  hash: string;
  drafts: Map<string, { title: string; body: string; requestId?: string }>;
}): React.ReactElement {
  const t = (en: string, de: string): string => (german ? de : en);
  const route = /^#bb\/(\d+)(?:\/(\d+))?(?:\/(\d+))?$/.exec(hash);
  const f = Number(route?.[1] || 0),
    id = Number(route?.[2] || 0),
    after = Number(route?.[3] || 0);
  const [screen, setScreen] = useState<Screen>();
  const [revision, reload] = useState(0);
  const [failure, fail] = useState("");
  const [uploading, setUploading] = useState(false);
  const [saving, save] = useState(false);
  const [draft, setDraft] = useState<{ item?: Entry; kind: Kind }>();
  const locked = React.useRef(false);
  const [mode, setMode] = useState<Protection>();
  const [diagnose, allow] = useState(false);
  useEffect(() => {
    let active = true;
    if ((failure && !screen) || screen?.data.admin)
      void repo
        .canDiagnose()
        .then((ok) => {
          if (active) allow(ok);
        })
        .catch(() => {
          if (active) allow(false);
        });
    return () => {
      active = false;
    };
  }, [failure, screen, repo]);
  useEffect(() => {
    let active = true;
    if (draft && !draft.item)
      void repo
        .protection(draft.kind)
        .then((m) => {
          if (active) setMode(m);
        })
        .catch(() => {
          if (active) setMode("unknown");
        });
    return () => {
      active = false;
    };
  }, [draft, repo]);
  const [body, text] = useState("");
  const [title, name] = useState("");
  const [snapshot, setSnapshot] = useState<Snapshot>();
  const [profile, setProfile] = useState<string>();
  const [, bump] = useState(0);
  const changed = (): void => bump((v) => v + 1);
  const [query, filter] = useState("");
  const stamp = (date: string): string =>
    new Date(date).toLocaleString(german ? "de-DE" : "en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  useEffect(() => {
    if (!draft || (!body && !title)) return;
    const warn = (e: BeforeUnloadEvent): void => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [draft, !!body, !!title]);
  const message = (err: Error): string => explain(err, t);
  useEffect(() => {
    let active = true;
    async function load(): Promise<void> {
      const data = await repo.open();
      if (f && !data.forums.some((x) => x.id === f)) throw new Error("404");
      const topic = id ? await repo.topic(id) : undefined;
      if (topic && topic.parent !== f) throw new Error("404");
      const page = f
        ? await repo.page(id ? "posts" : "topics", id || f, after)
        : { entries: [] };
      if (!active) return;
      setScreen({ data, page, topic });
      if (id) {
        const rows = page.entries;
        remember(
          marker(repo.scope, data.user, id),
          rows.length ? rows[rows.length - 1].id : 0,
        );
      } else {
        repo
          .snapshot()
          .then((result) => {
            if (active) setSnapshot(result);
          })
          .catch(() => {
            if (active) setSnapshot(undefined);
          });
      }
    }
    load().catch((e) => {
      if (active) fail(message(e));
    });
    return () => {
      active = false;
    };
  }, [revision, repo, f, id, after]);
  function refresh(): void {
    setSnapshot(undefined);
    setScreen(undefined);
    fail("");
    reload((v) => v + 1);
  }
  const draftKey = repo.scope + ":" + f + ":" + id;
  useEffect(() => {
    if (draft && !draft.item) {
      const old = drafts.get(draftKey);
      if (body || title)
        drafts.set(draftKey, {
          body,
          title,
          requestId:
            old?.body === body && old.title === title
              ? old.requestId
              : undefined,
        });
      else drafts.delete(draftKey);
    }
  }, [draft, drafts, draftKey, body, title]);
  function compose(kind: Kind, item?: Entry): void {
    setMode(undefined);
    setDraft({ kind, item });
    const previous = !item ? drafts.get(draftKey) : undefined;
    text(item?.body || previous?.body || "");
    name(previous?.title || "");
    fail("");
  }
  async function submit(event: React.FormEvent): Promise<void> {
    event.preventDefault();
    if (
      !draft ||
      saving ||
      uploading ||
      locked.current ||
      (!draft.item && mode !== "enabled" && mode !== "legacy")
    )
      return;
    locked.current = true;
    save(true);
    fail("");
    try {
      if (draft.item) {
        await repo.update(draft.kind, draft.item, body);
        setDraft(undefined);
        refresh();
      } else {
        const old = drafts.get(draftKey);
        const requestId =
          (old?.body === body && old.title === title && old.requestId) ||
          crypto.randomUUID();
        drafts.set(draftKey, {
          body,
          title,
          requestId:
            mode === "enabled" || old?.requestId ? requestId : undefined,
        });
        const created = await repo.create(
          draft.kind,
          id || f,
          body,
          title,
          requestId,
          mode === "enabled" || !!old?.requestId,
        );
        drafts.delete(draftKey);
        const target = id
          ? link(
              f,
              id,
              screen?.page.entries.length === size ? created - 1 : after,
            )
          : link(f, created);
        setDraft(undefined);
        if (target === hash) refresh();
        else location.hash = target;
      }
    } catch (e) {
      fail(message(e as Error));
    } finally {
      locked.current = false;
      save(false);
    }
  }
  const data = screen?.data;
  const ctx: Context | undefined = data ? { data, repo, t, stamp } : undefined;
  const community = useCommunity(ctx, id, revision);
  const pending = ctx ? notifications(ctx, snapshot).length : 0;
  const forum = data?.forums.find((x) => x.id === f);
  const page = screen?.page;
  const topic = screen?.topic;
  const matches =
    data?.forums.filter(
      (x) =>
        (x.title + " " + x.description + " " + x.category)
          .toLowerCase()
          .indexOf(query.trim().toLowerCase()) >= 0,
    ) || [];
  const categories = matches
    .map((x) => x.category)
    .filter((x, i, a) => a.indexOf(x) === i);
  function summary(forumId: number, topicId?: number): React.ReactNode {
    return snapshot && data ? (
      <Stats
        snapshot={snapshot}
        forum={forumId}
        topic={topicId}
        t={t}
        stamp={stamp}
        scope={repo.scope}
        user={data.user}
      />
    ) : null;
  }
  function quote(item: Entry): void {
    compose("posts");
    const excerpt = item.body
      .slice(0, 1200)
      .split("\n")
      .map((line) => "> " + line)
      .join("\n");
    text(
      (drafts.get(draftKey)?.body ? drafts.get(draftKey)!.body + "\n\n" : "") +
        "> **" +
        item.author +
        "**\n>\n" +
        excerpt +
        (item.body.length > 1200 ? "…" : "") +
        "\n\n",
    );
  }
  function post(item: Entry, kind: Kind): React.ReactElement {
    return (
      <article key={kind + item.id}>
        <header>
          <i>{initials(item.author)}</i>
          <a
            href={"#author-" + item.owner}
            aria-expanded={profile === kind + item.id}
            onClick={(e) => {
              e.preventDefault();
              setProfile(
                profile === kind + item.id ? undefined : kind + item.id,
              );
            }}
          >
            <strong>{item.author}</strong>
          </a>
          <time>
            {stamp(item.created)}{" "}
            {item.modified !== item.created
              ? t("· edited", "· bearbeitet")
              : ""}
          </time>
          {data?.write && !draft && (
            <Button onClick={() => quote(item)}>
              {t("Quote reply", "Zitieren")}
            </Button>
          )}
          {data?.edit && item.owner === data.user && !draft && (
            <Button onClick={() => compose(kind, item)}>
              {t("Edit", "Bearbeiten")}
            </Button>
          )}
        </header>
        {profile === kind + item.id && (
          <Author item={item} repo={repo} t={t} stamp={stamp} />
        )}
        {kind === "posts" && community.answer === item.id && (
          <strong className={css.solution}>
            {t("✓ Accepted answer", "✓ Akzeptierte Lösung")}
          </strong>
        )}
        <Message body={item.body} />
        <PostHistory key={item.version} {...{ repo, item, kind, t, stamp }} />
        {community.panel(kind + ":" + item.id)}
        {ctx && data?.write && !draft && (
          <Flag ctx={ctx} topic={id} reply={kind === "topics" ? 0 : item.id} />
        )}
        <a
          className={css.permalink}
          href={link(f, id, kind === "posts" ? item.id - 1 : 0)}
        >
          {t("Permalink", "Direktlink")} · #{item.id}
        </a>
      </article>
    );
  }
  return (
    <FileSource.Provider value={repo}>
      <div
        data-spfxbb="1.1"
        data-theme={dark === undefined ? undefined : dark ? "dark" : "light"}
        className={css.board}
        lang={german ? "de" : "en"}
      >
        <header>
          <a href={home} className={css.logo}>
            <b aria-hidden="true">◫</b> SPFxBB
          </a>
          {ctx && (
            <nav
              className={css.mainNav}
              aria-label={t("Community", "Community")}
            >
              <a href="#bb/search">{t("Search", "Suche")}</a>
              <a href="#bb/saved">{t("Saved", "Favoriten")}</a>
              <a href="#bb/watch">
                {t("Following", "Abonnements")}
                {pending > 0 ? " (" + pending + ")" : ""}
              </a>
              {data?.admin && (
                <a href="#bb/setup">{t("Manage", "Verwalten")}</a>
              )}
            </nav>
          )}
          {diagnose && (
            <a href="#bb/diagnostics">{t("Diagnostics", "Diagnose")}</a>
          )}
          {demo}
          {data && <i title={data.name}>{initials(data.name)}</i>}
        </header>
        {f > 0 && (
          <nav aria-label={t("Breadcrumb", "Pfad")}>
            <a href={home}>{t("Forums", "Foren")}</a> /{" "}
            <a href={link(f)}>{forum?.title}</a>
            {id > 0 && " / " + t("Topic", "Thema")}
          </nav>
        )}
        {!screen && !failure && <p role="status">{t("Loading…", "Laden…")}</p>}
        {ctx && hash === "#bb/search" ? (
          <Search {...ctx} />
        ) : ctx && (hash === "#bb/saved" || hash === "#bb/watch") ? (
          <Personal
            ctx={ctx}
            kind={hash === "#bb/saved" ? "saved" : "watch"}
            changed={changed}
            snapshot={snapshot}
          />
        ) : ctx && hash === "#bb/setup" && data?.admin ? (
          <>
            <Setup ctx={ctx} />
            <Queue ctx={ctx} />
          </>
        ) : (
          screen && (
            <>
              <section className={css.heading}>
                <div>
                  <h2>
                    {topic?.title ||
                      forum?.title ||
                      t("Community forums", "Community-Foren")}
                  </h2>
                  {!topic && (
                    <span>
                      {forum?.description ||
                        t(
                          "Browse discussions by forum.",
                          "Diskussionen nach Forum durchsuchen.",
                        )}
                    </span>
                  )}
                </div>
                {!f ? (
                  <input
                    type="search"
                    aria-label={t("Find a forum", "Forum suchen")}
                    placeholder={t("Find a forum…", "Forum suchen…")}
                    value={query}
                    onChange={(e) => filter(e.target.value)}
                  />
                ) : (
                  data?.write &&
                  !draft && (
                    <Button
                      className={css.primary}
                      onClick={() => compose(id ? "posts" : "topics")}
                    >
                      {id
                        ? t("Reply", "Antworten")
                        : t("New topic", "Neues Thema")}
                    </Button>
                  )
                )}
              </section>
              {ctx && !!id && (
                <>
                  <div className={css.actions}>
                    <Toggle kind="saved" ctx={ctx} id={id} changed={changed} />
                    <Toggle kind="watch" ctx={ctx} id={id} changed={changed} />
                    {community.pin}
                    {community.answer > 0 && (
                      <a href={link(f, id, community.answer - 1)}>
                        {t("View solution", "Zur Lösung")}
                      </a>
                    )}
                  </div>
                  {community.notice}
                </>
              )}
              {ctx && !!f && !id && !after && !draft && (
                <Pins ctx={ctx} forum={f} />
              )}
              {snapshot?.partial && (
                <p role="status">
                  {t(
                    "Recent activity only · counts are minimums for up to 200 topics and 200 replies. Replies to older topics outside this window are excluded.",
                    "Nur letzte Aktivitäten · Mindestzahlen aus bis zu 200 Themen und 200 Antworten. Antworten zu Themen außerhalb dieses Ausschnitts fehlen.",
                  )}
                </p>
              )}
              {!f &&
                categories.map((category) => (
                  <section key={category}>
                    <h3>{category}</h3>
                    {matches
                      .filter((x) => x.category === category)
                      .map((x) => (
                        <div className={css.row} key={x.id}>
                          <b aria-hidden="true">
                            <svg
                              width="22"
                              height="22"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="1.7"
                              strokeLinejoin="round"
                            >
                              <path d="M4 4h16v13H9l-5 4zM8 9h8M8 12h5" />
                            </svg>
                          </b>
                          <div>
                            <a className={css.forumLink} href={link(x.id)}>
                              <strong>{x.title}</strong>
                            </a>
                            <span>{x.description}</span>
                          </div>
                          {summary(x.id)}
                          <em>›</em>
                        </div>
                      ))}
                  </section>
                ))}
              {!f && !matches.length && (
                <p>{t("No matching forums.", "Keine passenden Foren.")}</p>
              )}
              {!draft && !!f && drafts.has(draftKey) && data?.write && (
                <button onClick={() => compose(id ? "posts" : "topics")}>
                  {t("Resume draft", "Entwurf fortsetzen")}
                </button>
              )}
              {draft && (
                <form onSubmit={submit}>
                  {!draft.item && mode && mode !== "enabled" && (
                    <p role="status">
                      {explain(
                        Error(
                          mode === "legacy"
                            ? "request.legacy"
                            : mode === "denied"
                              ? "permission.read"
                              : mode === "invalid"
                                ? "request.invalid"
                                : "schema.unreadable",
                        ),
                        t,
                      )}
                    </p>
                  )}
                  <h3>
                    {draft.item
                      ? t("Edit post", "Beitrag bearbeiten")
                      : id
                        ? t("Your reply", "Deine Antwort")
                        : t("New topic", "Neues Thema")}
                  </h3>
                  {!draft.item && !id && (
                    <label>
                      {t("Title", "Titel")}
                      <input
                        autoFocus
                        required
                        maxLength={180}
                        value={title}
                        onChange={(e) => name(e.target.value)}
                      />
                    </label>
                  )}
                  <fieldset disabled={saving || uploading}>
                    <Editor
                      t={t}
                      body={body}
                      text={text}
                      focus={!!id || !!draft.item}
                    />
                  </fieldset>
                  <Upload
                    repo={repo}
                    t={t}
                    body={body}
                    text={text}
                    busy={uploading}
                    setBusy={setUploading}
                  />
                  <Button
                    className={css.primary}
                    type="submit"
                    disabled={
                      saving ||
                      uploading ||
                      !body.trim() ||
                      (!draft.item &&
                        mode !== "enabled" &&
                        mode !== "legacy") ||
                      (!id && !draft.item && !title.trim())
                    }
                  >
                    {draft.item
                      ? t("Save", "Speichern")
                      : t("Publish", "Veröffentlichen")}
                  </Button>
                  <Button
                    type="button"
                    disabled={saving || uploading}
                    onClick={() => {
                      if (!draft.item) drafts.delete(draftKey);
                      setDraft(undefined);
                      fail("");
                    }}
                  >
                    {t("Cancel", "Abbrechen")}
                  </Button>
                </form>
              )}
            </>
          )
        )}
        {failure && (
          <p role="alert">
            {failure}{" "}
            {!draft && (
              <Button onClick={refresh}>
                {t("Retry", "Erneut versuchen")}
              </Button>
            )}
          </p>
        )}
        {topic && post(topic, "topics")}
        {!!f && page && (
          <section>
            <h3>
              {id
                ? t("Replies", "Antworten")
                : t("Topics · newest first", "Themen · neueste zuerst")}
            </h3>
            {page.entries.map((item) =>
              id ? (
                post(item, "posts")
              ) : (
                <a key={item.id} className={css.row} href={link(f, item.id)}>
                  <i>{initials(item.author)}</i>
                  <div>
                    <strong>{item.title}</strong>
                    <span>
                      {item.author} · {stamp(item.created)}
                    </span>
                  </div>
                  {summary(f, item.id)}
                  <em>›</em>
                </a>
              ),
            )}
            {!page.entries.length && (
              <p>
                {id
                  ? t("No replies yet.", "Noch keine Antworten.")
                  : t("No topics yet.", "Noch keine Themen.")}
              </p>
            )}
          </section>
        )}
        <footer>
          {after > 0 && (
            <a href={link(f, id)}>{t("First page", "Erste Seite")}</a>
          )}
          {page?.next && (
            <a href={link(f, id, page.next)}>{t("Next page →", "Weiter →")}</a>
          )}
        </footer>
      </div>
    </FileSource.Provider>
  );
}
