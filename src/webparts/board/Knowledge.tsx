import { PublicationPanel } from "./Publication";
import { RelatedArticles } from "./RelatedArticles";
import { KnowledgeFeedback } from "./KnowledgeFeedback";
import { ReviewPanel } from "./KnowledgeReview";
import * as React from "react";
import {
  Badge,
  Button,
  Card,
  Field,
  Link,
  MessageBar,
  MessageBarBody,
  SearchBox,
  Select,
  Spinner,
  Subtitle2,
  Title2,
} from "@fluentui/react-components";
import { ArrowDownloadRegular, BookOpenRegular } from "@fluentui/react-icons";
import { Snapshot, Summary } from "./activity";
import { Context } from "./Discover";
import { Message, Translate } from "./Editor";
import { Entry, Repository, SignalPage } from "./model";
import { prefix, topicName, types } from "./CommunityHub";
import { download, topicUrl } from "./Digest";
import { explain } from "./errors";
import css from "./Board.module.scss";

const token = new RegExp("[\\p{L}\\p{N}]+", "gu");
const tagPattern = new RegExp("(?:^|\\s)#([\\p{L}\\p{N}_-]+)", "gu");
export function tags(title: string): string[] {
  return Array.from(
    new Set((title.match(tagPattern) || []).map((x) => x.trim().toLowerCase())),
  );
}
function terms(title: string): string[] {
  return Array.from(
    new Set(
      (topicName(title).toLowerCase().match(token) || []).filter(
        (x) =>
          x.length >= 3 &&
          !/^(how|what|the|and|for|with|wie|was|der|die|das|und|mit|ich|ist|einen|eine)$/.test(
            x,
          ),
      ),
    ),
  );
}
export function related(
  title: string,
  topics: Summary[],
  forum: number,
): Summary[] {
  const words = terms(title);
  if (!words.length) return [];
  return topics
    .map((topic) => {
      const other = terms(topic.title);
      const score = words.filter((x) => other.indexOf(x) >= 0).length;
      return {
        topic,
        score: score ? score * 2 + Number(topic.parent === forum) : 0,
      };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map((x) => x.topic);
}
export function Similar({
  title,
  topics,
  forum,
  t,
}: {
  title: string;
  topics: Summary[];
  forum: number;
  t: Translate;
}): React.ReactElement | null {
  const rows = React.useMemo(
    () => related(title, topics, forum),
    [title, topics, forum],
  );
  return rows.length ? (
    <aside className={css.profile}>
      <Subtitle2>{t("Related discussions", "Ähnliche Diskussionen")}</Subtitle2>
      {rows.map((x) => (
        <Link key={x.id} href={"#bb/" + x.parent + "/" + x.id}>
          {x.title}
        </Link>
      ))}
    </aside>
  ) : null;
}
export function answers(page: SignalPage): Map<number, number> {
  const selected = new Map<number, number>();
  const seen = new Set<number>();
  for (const row of page.rows.slice().sort((a, b) => b.id - a.id)) {
    if (
      row.target !== "answer" ||
      seen.has(row.topic) ||
      !Number.isSafeInteger(row.topic) ||
      row.topic < 1
    )
      continue;
    seen.add(row.topic);
    const id = Number(row.value);
    if (/^[1-9]\d*$/.test(row.value) && Number.isSafeInteger(id))
      selected.set(row.topic, id);
  }
  return selected;
}
type Article = { topic: Entry; solution?: Entry; controls: SignalPage };
export async function article(
  repo: Repository,
  summary: Summary,
): Promise<Article> {
  const [topic, signals] = await Promise.all([
    repo.topic(summary.id),
    repo.signals(summary.id, true),
  ]);
  if (topic.parent !== summary.parent || topic.id !== summary.id)
    throw Error("404");
  const id = answers(signals).get(topic.id);
  if (!id) {
    if (prefix(topic.title) === types[3]) return { topic, controls: signals };
    throw Error("404");
  }
  const solution = (await repo.posts([id])).find(
    (p) => p.id === id && p.parent === topic.id,
  );
  if (!solution) throw Error("404");
  return { topic, solution, controls: signals };
}
export function articleText(a: Article, t: Translate, base?:string): string {
  const { topic, solution } = a;
  const format = (row: Entry) =>
    row.body + "\n\n" + row.author + " · " + row.modified;
  return [
    topicName(topic.title),
    format(topic),
    ...(solution
      ? [t("Accepted answer", "Akzeptierte Lösung"), format(solution)]
      : []),
    t("Source", "Quelle"),
    topicUrl(topic,base) + (solution ? "/" + (solution.id - 1) : ""),
  ].join("\n\n");
}
export async function exportFaq(repo: Repository, candidates: Summary[], t: Translate, base?:string): Promise<{text:string; omitted:number; included:number}> {
  const articles: string[]=[];
  let missed=0;
  for(const candidate of candidates.slice(0,10)) {
    try { articles.push(articleText(await article(repo,candidate),t,base)); }
    catch { missed++; }
  }
  return {text:[t("FAQ · verified source excerpts","FAQ · geprüfte Quellenauszüge"),
    t("Up to ten matching candidates; exports are copies, not published knowledge pages.","Bis zu zehn passende Kandidaten; Exportkopien, keine veröffentlichten Wissensseiten."),
    ...articles,
    t("Included","Enthalten")+": "+articles.length+" · "+t("Unavailable or changed","Nicht verfügbar oder geändert")+": "+missed].join("\n\n"),
    included:articles.length,omitted:missed};
}
function Reader({
  summary,
  ctx,
  candidates,
}: {
  summary: Summary;
  ctx: Context;
  candidates:Summary[];
}): React.ReactElement {
  const { repo, t, stamp } = ctx;
  const [a, set] = React.useState<Article>(),
    [error, fail] = React.useState(""), [revision, refresh] = React.useState(0);
  React.useEffect(() => {
    let active = true;
    set(undefined); fail("");
    void article(repo, summary)
      .then((r) => {
        if (active) set(r);
      })
      .catch((e) => {
        if (active) fail(explain(e, t));
      });
    return () => {
      active = false;
    };
  }, [repo, summary, revision]);
  if (error)
    return (
      <MessageBar intent="warning">
        <MessageBarBody>{error}</MessageBarBody>
      </MessageBar>
    );
  if (!a) return <Spinner size="small" />;
  const { topic, solution } = a;
  return (
    <Card appearance="outline">
      <Subtitle2 as="h3">{topicName(topic.title)}</Subtitle2>
      <small>
        {topic.author} · {stamp(topic.modified)}
      </small>
      <Message body={topic.body} german={t("en","de")==="de"}/>
      {solution && (
        <>
          <Badge appearance="tint" color="success">
            {t("Accepted answer", "Akzeptierte Lösung")}
          </Badge>
          <Message body={solution.body} german={t("en","de")==="de"}/>
          <small>
            {solution.author} · {stamp(solution.modified)}
          </small>
        </>
      )}
      <ReviewPanel ctx={ctx} source={a} reload={()=>refresh(n=>n+1)} fresh={()=>article(repo,summary)} />
      <PublicationPanel ctx={ctx} source={a} reload={()=>refresh(n=>n+1)} fresh={()=>article(repo,summary)}/>
      <KnowledgeFeedback ctx={ctx} source={a} fresh={()=>article(repo,summary)} />
      <RelatedArticles ctx={ctx} topic={a.topic} controls={a.controls} candidates={candidates} reload={()=>refresh(n=>n+1)}/>
      <div className={css.actions}>
        <Button
          icon={<ArrowDownloadRegular />}
          onClick={() =>
            download(articleText(a, t, ctx.shareBase), "SPFxBB-" + topic.id + ".txt")
          }
        >
          {t("Export article", "Artikel exportieren")}
        </Button>
        <Link href={"#bb/" + topic.parent + "/" + topic.id}>
          {t("Open discussion", "Diskussion öffnen")}
        </Link>
      </div>
    </Card>
  );
}
export function Knowledge({
  ctx,
  s,
}: {
  ctx: Context;
  s: Snapshot;
}): React.ReactElement {
  const { repo, data, t } = ctx;
  const [controls, set] = React.useState<SignalPage>(),
    [error, fail] = React.useState(""),
    [tick, retry] = React.useState(0);
  const [query, filter] = React.useState(""),
    [forum, select] = React.useState(0),
    [kind, choose] = React.useState("library"),
    [limit, more] = React.useState(12),
    [active, open] = React.useState(0), [exporting,setExporting]=React.useState(false), [exportNote,note]=React.useState("");
  React.useEffect(() => {
    let live = true;
    fail("");
    void repo
      .signals(0, true)
      .then((r) => {
        if (live) set(r);
      })
      .catch((e) => {
        if (live) fail(explain(e, t));
      });
    return () => {
      live = false;
    };
  }, [repo, tick]);
  if (error)
    return (
      <MessageBar intent="error">
        <MessageBarBody>
          {error}{" "}
          <Button onClick={() => retry(tick + 1)}>
            {t("Retry", "Erneut versuchen")}
          </Button>
        </MessageBarBody>
      </MessageBar>
    );
  if (!controls) return <Spinner />;
  const solved = answers(controls);
  const topics = s.topics
    .slice()
    .reverse()
    .filter(
      (x) =>
        data.forums.some((f) => f.id === x.parent) &&
        (!forum || forum === x.parent),
    );
  const choices = Array.from(
    new Set(topics.reduce<string[]>((all, x) => all.concat(tags(x.title)), [])),
  ).slice(0, 12);
  const matches = topics.filter((x) => {
    const guide = prefix(x.title) === types[3],
      done = solved.has(x.id);
    const text = query.toLowerCase().trim();
    if (
      text.startsWith("#")
        ? tags(x.title).indexOf(text) < 0
        : x.title.toLowerCase().indexOf(text) < 0
    )
      return false;
    return (
      kind === "all" ||
      (kind === "library" && (guide || done)) ||
      (kind === "solved" && done) ||
      (kind === "guides" && guide) ||
      (kind === "open" && !controls.partial && !done && prefix(x.title) === types[1])
    );
  });
  return (
    <section>
      <Title2 as="h2" block>
        {t("Knowledge library", "Wissensbibliothek")}
      </Title2>
      <Link href="#bb/published">{t("Publication collection","Publikationssammlung")}</Link>
      <p>
        {t(
          "Browse guides and discussions with an accepted answer.",
          "Anleitungen und Diskussionen mit akzeptierter Lösung durchsuchen.",
        )}
      </p>
      <div className={css.filters}>
        <Field label={t("Title or #tag", "Titel oder #Tag")}>
          <SearchBox value={query} onChange={(_, d) => filter(d.value)} />
        </Field>
        <Field label={t("View", "Ansicht")}>
          <Select value={kind} onChange={(e) => choose(e.target.value)}>
            <option value="library">{t("Knowledge", "Wissen")}</option>
            <option value="guides">{t("Guides", "Anleitungen")}</option>
            <option value="solved">{t("Solved", "Gelöst")}</option>
            <option value="open" disabled={controls.partial}>
              {t("Open questions", "Offene Fragen")}
            </option>
            <option value="all">{t("All topics", "Alle Themen")}</option>
          </Select>
        </Field>
        <Field label="Forum">
          <Select
            value={String(forum)}
            onChange={(e) => select(Number(e.target.value))}
          >
            <option value="0">{t("All forums", "Alle Foren")}</option>
            {data.forums.map((f) => (
              <option key={f.id} value={f.id}>
                {f.title}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      <div className={css.actions}>
        {choices.map((tag) => (
          <Button
            key={tag}
            size="small"
            appearance="subtle"
            onClick={() => {
              filter(tag);
              choose("all");
            }}
          >
            {tag}
          </Button>
        ))}
      </div>
      {(s.partial || controls.partial) && (
        <MessageBar>
          <MessageBarBody>
            {t(
              "Limited to 200 recent topics and 500 recent control records. Older solutions may be missing.",
              "Auf 200 aktuelle Themen und 500 letzte Steuerungseinträge begrenzt. Ältere Lösungen können fehlen.",
            )}
          </MessageBarBody>
        </MessageBar>
      )}
      <div className={css.actions}>
        <Button disabled={exporting || !matches.some(x=>prefix(x.title)===types[3]||solved.has(x.id))}
          icon={<ArrowDownloadRegular />} onClick={async()=>{
            setExporting(true);note("");
            try {const result=await exportFaq(repo,matches.filter(x=>prefix(x.title)===types[3]||solved.has(x.id)),t,ctx.shareBase);
              if(result.included) download(result.text,"SPFxBB-FAQ.md");
              note(t("Exported","Exportiert")+": "+result.included+" · "+t("Skipped","Übersprungen")+": "+result.omitted);
            } catch {note(t("FAQ export failed","FAQ-Export fehlgeschlagen"));}
            finally{setExporting(false);}
          }}>{t("Export first 10 knowledge sources (FAQ)","Erste 10 Wissensquellen exportieren (FAQ)")}</Button>
        {exportNote&&<span role="status">{exportNote}</span>}
      </div>
      <Subtitle2 as="h3" block>
        {matches.length} {t("results", "Treffer")}
      </Subtitle2>
      {matches.slice(0, limit).map((topic) => {
        const done = solved.has(topic.id),
          guide = prefix(topic.title) === types[3];
        return (
          <div key={topic.id}>
            <div className={css.row}>
              <div>
                <Link href={"#bb/" + topic.parent + "/" + topic.id}>
                  {topicName(topic.title)}
                </Link>
                <span>
                  {topic.author} · {ctx.stamp(topic.created)}
                </span>
              </div>
              {done || guide ? (
                <Button
                  appearance="subtle"
                  icon={<BookOpenRegular />}
                  aria-expanded={active === topic.id}
                  onClick={() => open(active === topic.id ? 0 : topic.id)}
                >
                  {done
                    ? t("Read solution", "Lösung lesen")
                    : t("Read guide", "Anleitung lesen")}
                </Button>
              ) : null}
            </div>
            {active === topic.id && <Reader ctx={ctx} summary={topic} candidates={s.topics} />}
          </div>
        );
      })}
      {matches.length > limit && (
        <Button onClick={() => more(limit + 12)}>
          {t("Show more", "Mehr anzeigen")}
        </Button>
      )}
    </section>
  );
}
