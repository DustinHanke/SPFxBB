import * as React from "react";
import { Badge, Button, Card, Link, MessageBar, MessageBarBody, Subtitle2, Text, Title2 } from "@fluentui/react-components";
import { ArrowDownloadRegular } from "@fluentui/react-icons";
import type { Snapshot } from "./activity";
import type { Forum, SignalPage } from "./model";
import type { Context } from "./Discover";
import { answers } from "./Knowledge";
import { prefix, types } from "./CommunityHub";
import { download } from "./Digest";
import css from "./Board.module.scss";

export interface ForumMetrics {
  forum: Forum;
  topics: number;
  replies: number;
  contributors: number;
  questions: number;
  markedSolved?: number;
  medianObservedReplyMinutes?: number;
}
export function forumMetrics(s: Snapshot, forums: Forum[], controls?: SignalPage): ForumMetrics[] {
  const solved = controls && !controls.partial ? answers(controls) : undefined;
  const replies = new Map<number, typeof s.posts>();
  for (const post of s.posts) {
    const rows = replies.get(post.parent) || [];
    rows.push(post);
    replies.set(post.parent, rows);
  }
  return forums.map(forum => {
    const topics = s.topics.filter(topic => topic.parent === forum.id);
    const posts = topics.reduce<typeof s.posts>((all,topic)=>all.concat(replies.get(topic.id)||[]),[]);
    const questions = topics.filter(topic => prefix(topic.title) === types[1]);
    const durations = topics.reduce<number[]>((all,topic) => {
      const start = Date.parse(topic.created);
      const values = (replies.get(topic.id) || []).map(post => Date.parse(post.created)-start).filter(delta => Number.isFinite(delta) && delta >= 0);
      if(values.length) all.push(Math.min(...values)/60000);
      return all;
    },[]).sort((a,b)=>a-b);
    const mid = Math.floor(durations.length/2);
    return { forum, topics: topics.length, replies: posts.length,
      contributors: new Set([...topics,...posts].map(row=>row.owner).filter(id=>id>0)).size,
      questions: questions.length,
      markedSolved: solved ? questions.filter(topic=>solved.has(topic.id)).length : undefined,
      medianObservedReplyMinutes: durations.length ? Math.round(durations.length % 2 ? durations[mid] : (durations[mid-1]+durations[mid])/2) : undefined
    };
  });
}
function csvCell(value: unknown): string {
  let s = value === undefined ? "" : String(value);
  // Spreadsheet formula injection is possible from owner-authored forum titles.
  if (/^[\s\uFEFF]*[=+\-@]/.test(s) || /^[\t\r\n]/.test(s)) s = "'" + s;
  return '"' + s.replace(/"/g,'""') + '"';
}
export function metricsCsv(rows: ForumMetrics[], partial: boolean): string {
  return [
    ["forum_id","forum","category","observed_topics","observed_replies","observed_contributors","observed_questions","questions_with_answer_marker","median_observed_first_reply_minutes","partial_activity"],
    ...rows.map(row => [row.forum.id,row.forum.title,row.forum.category,row.topics,row.replies,row.contributors,row.questions,row.markedSolved,row.medianObservedReplyMinutes,partial])
  ].map(row=>row.map(csvCell).join(",")).join("\r\n");
}
export function AdminDashboard({ctx,s}:{ctx:Context;s:Snapshot}):React.ReactElement | null {
  const {data,repo,t}=ctx;
  const [controls,set]=React.useState<SignalPage>();
  const [failed,fail]=React.useState(false);
  React.useEffect(()=>{
    let active=true;
    if (data.admin) void repo.signals(0,true).then(value=>{if(active)set(value)}).catch(()=>{if(active)fail(true)});
    return ()=>{active=false};
  },[repo,data.admin,s]);
  if(!data.admin) return null;
  const rows=forumMetrics(s,data.forums,controls), limited=s.partial;
  const solved=controls&&!controls.partial?answers(controls):undefined;
  const visible=new Set(data.forums.map(f=>f.id));
  const gaps=solved?s.topics.filter(x=>visible.has(x.parent)&&prefix(x.title)===types[1]&&!solved.has(x.id))
    .sort((a,b)=>a.created.localeCompare(b.created)).slice(0,10):[];
  return <section aria-label={t("Community analytics","Community-Statistik")}>
    <Title2 as="h2" block>{t("Community analytics","Community-Statistik")}</Title2>
    <p>{t("Observed activity in up to 200 topics and 200 replies. Not an all-time report.","Erfasste Aktivitäten aus bis zu 200 Themen und 200 Antworten. Keine Gesamtstatistik.")}</p>
    {(limited || controls?.partial || failed) && <MessageBar intent="warning"><MessageBarBody>
      {t("Incomplete activity or answer markers. Counts are minimums; unavailable metrics are shown as unknown.","Unvollständige Aktivitäten oder Lösungsmarkierungen. Zahlen sind Mindestwerte; unbekannte Werte werden gekennzeichnet.")}
    </MessageBarBody></MessageBar>}
    <Button icon={<ArrowDownloadRegular/>} onClick={()=>download(metricsCsv(rows,limited), "SPFxBB-forum-metrics.csv")}>{t("Export forum metrics (CSV)","Forenstatistik exportieren (CSV)")}</Button>
    <div className={css.directory}>
      {rows.map(row=><Card appearance="outline" key={row.forum.id}>
        <Subtitle2 as="h3"><Link href={"#bb/"+row.forum.id}>{row.forum.title}</Link></Subtitle2>
        <Text size={200}>{row.forum.category}</Text>
        <div className={css.actions}>
          <Badge appearance="tint">{row.topics}{limited?"+":""} {t("topics","Themen")}</Badge>
          <Badge appearance="tint">{row.replies}{limited?"+":""} {t("replies","Antworten")}</Badge>
          <Badge appearance="tint">{row.contributors}{limited?"+":""} {t("contributors","Autoren")}</Badge>
        </div>
        <Text>{t("Questions with an accepted-answer marker","Fragen mit Lösungsmarkierung")}: {row.markedSolved === undefined ? t("unknown","unbekannt") : row.markedSolved+" / "+row.questions}</Text>
        <Text>{t("Median time to first observed reply","Median bis zur ersten erfassten Antwort")}: {row.medianObservedReplyMinutes === undefined ? "—" : row.medianObservedReplyMinutes + " min"}</Text>
      </Card>)}
    </div>
    <Subtitle2 as="h3" block>{t("Knowledge gaps · questions without accepted answers","Wissenslücken · Fragen ohne akzeptierte Lösungen")}</Subtitle2>
    {!solved?<Text>{t("Answer status unknown; no gap classification.","Lösungsstatus unbekannt; keine Einstufung.")}</Text>:
      !gaps.length?<Text>{t("No matching questions in the observed window.","Keine passenden Fragen im erfassten Ausschnitt.")}</Text>:
      <ul>{gaps.map(topic=><li key={topic.id}><Link href={"#bb/"+topic.parent+"/"+topic.id}>{topic.title}</Link>{" · "}{ctx.stamp(topic.created)}</li>)}</ul>}
  </section>;
}
