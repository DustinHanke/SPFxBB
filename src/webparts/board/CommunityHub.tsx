import { contributionBadges } from "./Reputation";
import type { SignalPage } from "./model";
import * as React from "react";
import {
  Badge,
  Button,
  Card,
  Field,
  Input,
  Link,
  Persona,
  Select,
  Subtitle2,
  Title2,
} from "@fluentui/react-components";
import { Context } from "./Discover";
import { Snapshot, Summary } from "./activity";
import { Signal } from "./model";
import { Translate } from "./Editor";
import css from "./Board.module.scss";
export const types = ["", "[Q] ", "[Poll] ", "[Guide] "];
export function prefix(title: string): string {
  return types.slice(1).find((x) => title.startsWith(x)) || "";
}
export function topicName(title: string): string {
  return title.slice(prefix(title).length);
}
export function names(t: Translate): string[] {
  return [
    t("Discussion", "Diskussion"),
    t("Question", "Frage"),
    t("Poll", "Umfrage"),
    t("Guide", "Anleitung"),
  ];
}
export function TopicOptions({
  title,
  name,
  t,
}: {
  title: string;
  name: (s: string) => void;
  t: Translate;
}): React.ReactElement {
  const kind = prefix(title);
  return (
    <div className={css.filters}>
      <Field label={t("Topic type", "Themenart")}>
        <Select
          value={kind}
          onChange={(e) => name(e.target.value + topicName(title))}
        >
          {types.map((x, i) => (
            <option key={i} value={x}>
              {names(t)[i]}
            </option>
          ))}
        </Select>
      </Field>
      <Field
        label={t("Title", "Titel")}
        hint={t("Use #tags in your title.", "#Tags im Titel verwenden.")}
      >
        <Input
          autoFocus
          required
          maxLength={180 - kind.length}
          value={topicName(title)}
          onChange={(e) => name(kind + e.target.value)}
        />
      </Field>
    </div>
  );
}
export function tally(rows: Signal[], target: string): number[] {
  const votes = new Map<number, Signal>();
  rows.forEach((r) => {
    if (
      r.target === target &&
      r.user > 0 &&
      r.id > (votes.get(r.user)?.id || 0)
    )
      votes.set(r.user, r);
  });
  return ["yes", "no", "abstain"].map(
    (value) =>
      Array.from(votes.values()).filter((r) => r.value === value).length,
  );
}
export function contributors(s: Snapshot) {
  const people = new Map<number, Summary[]>();
  const parent = new Map(s.topics.map((x) => [x.id, x] as const));
  for (const item of [
    ...s.topics,
    ...s.posts.filter((x) => parent.has(x.parent)),
  ]) {
    if (item.owner <= 0) continue;
    const rows = people.get(item.owner) || [];
    rows.push(item);
    people.set(item.owner, rows);
  }
  return Array.from(people.values())
    .map((rows) =>
      rows.sort((a, b) => Date.parse(b.created) - Date.parse(a.created)),
    )
    .sort((a, b) => b.length - a.length);
}
export function People({
  ctx,
  s,
}: {
  ctx: Context;
  s: Snapshot;
}): React.ReactElement {
  const { t, stamp, repo, data } = ctx;
  const [controls,setControls]=React.useState<SignalPage>();
  const [order,sort]=React.useState("recent"),[forum,selectForum]=React.useState(0),[recognition,setRecognition]=React.useState("all");
  React.useEffect(()=>{
    let active=true;void repo.signals(0,true).then(value=>{if(active)setControls(value)}).catch(()=>{if(active)setControls(undefined)});
    return()=>{active=false};
  },[repo,s]);
  const forumIds=new Set(data.forums.map(f=>f.id));
  const visibleTopics=s.topics.filter(x=>forumIds.has(x.parent)&&(!forum||x.parent===forum));
  const visibleIds=new Set(visibleTopics.map(x=>x.id));
  const visible={...s,topics:visibleTopics,posts:s.posts.filter(x=>visibleIds.has(x.parent))};
  const badges=contributionBadges(visible,controls);
  const [query, filter] = React.useState(""),
    [limit, more] = React.useState(12);
  const people = contributors(visible).filter(a => a[0].author.toLowerCase().indexOf(query.trim().toLowerCase()) >= 0 && (recognition==="all" || recognition==="guides" && !!badges.get(a[0].owner)?.guides || recognition==="accepted" && !!controls&&!controls.partial&&!!badges.get(a[0].owner)?.accepted));
  if(order==="accepted"&&controls&&!controls.partial)people.sort((a,b)=>(badges.get(b[0].owner)?.accepted||0)-(badges.get(a[0].owner)?.accepted||0)||b.length-a.length);
  return (
    <section>
      <Title2 as="h2" block>
        {t("Active contributors", "Aktive Autoren")}
      </Title2>
      <div className={css.actions}>
        <Link href="#bb/reputation">{t("Reputation toplist","Reputations-Topliste")}</Link>
        <Link href="#bb/profile">{t("My profile","Mein Profil")}</Link>
      </div>
      <p>
        {t(
          "Based on up to 200 recent topics and 200 replies to those topics.",
          "Basis sind bis zu 200 aktuelle Themen und 200 Antworten zu diesen Themen.",
        )}
      </p>
      <p>{t("Contribution badges describe observed board activity, not expertise or staff performance. Self-accepted replies are excluded.","Beitragsabzeichen beschreiben erfasste Forenaktivität, nicht Expertise oder Mitarbeiterleistung. Eigene akzeptierte Antworten sind ausgeschlossen.")}</p>
      <Field label={t("Contributor order","Autorenreihenfolge")}>
        <Select value={order} onChange={(_,choice)=>{sort(choice.value);more(12);}}>
          <option value="recent">{t("Most contributions","Meiste Beiträge")}</option>
          <option value="accepted" disabled={!controls||controls.partial}>{t("Most observed accepted answers","Meiste erfasste Lösungen")}</option>
        </Select>
      </Field>
      <div className={css.filters}><Field label={t("Contribution forum","Beitragsforum")}><Select value={String(forum)} onChange={(_,d)=>{selectForum(Number(d.value));more(12);}}><option value="0">{t("All forums","Alle Foren")}</option>{data.forums.map(f=><option key={f.id} value={f.id}>{f.title}</option>)}</Select></Field><Field label={t("Recognition filter","Anerkennungsfilter")}><Select value={recognition} onChange={(_,d)=>{setRecognition(d.value);more(12);}}><option value="all">{t("All contributors","Alle Autoren")}</option><option value="guides">{t("Guide authors","Anleitungsautoren")}</option><option value="accepted" disabled={!controls||controls.partial}>{t("Accepted-answer contributors","Autoren akzeptierter Lösungen")}</option></Select></Field></div>
      <Field label={t("Find a person", "Person suchen")}>
        <Input
          value={query}
          onChange={(e) => {
            filter(e.target.value);
            more(12);
          }}
        />
      </Field>
      <div className={css.directory}>
        {people.slice(0, limit).map((rows) => {
          const person = rows[0],
            count = rows.filter((x) => s.topics.indexOf(x) >= 0).length;
          const earned=badges.get(person.owner);
          return (
            <Card key={person.owner} appearance="outline">
              <Persona
                name={person.author}
                avatar={{ color: "colorful" }}
                secondaryText={stamp(person.created)}
              />
              <Link href={"#bb/person/"+person.owner}>{t("Open profile","Profil öffnen")}</Link>
              <div>
                <Badge appearance="tint">
                  {count} {t("topics", "Themen")}
                </Badge>{" "}
                <Badge appearance="tint" color="informative">
                  {rows.length - count} {t("replies", "Antworten")}
                </Badge>
              </div>
              <div className={css.actions}>
                {!!earned?.guides && <Badge appearance="tint">{t("Guide author","Anleitungsautor")} · {earned.guides}</Badge>}
                {!!earned?.accepted && <Badge color="success" appearance="tint">{t("Accepted answers","Akzeptierte Lösungen")} · {earned.accepted}</Badge>}
              </div>
              <Subtitle2>
                {t("Recent contributions", "Letzte Beiträge")}
              </Subtitle2>
              {rows.slice(0, 3).map((item, i) => {
                const reply = s.topics.indexOf(item) < 0;
                const topic = reply
                  ? s.topics.find((x) => x.id === item.parent)
                  : item;
                return (
                  topic && (
                    <Link
                      key={i}
                      href={
                        "#bb/" +
                        topic.parent +
                        "/" +
                        topic.id +
                        (reply ? "/" + (item.id - 1) : "")
                      }
                    >
                      {topic.title}
                    </Link>
                  )
                );
              })}
            </Card>
          );
        })}
      </div>
      {!people.length && (
        <p>{t("No contributors found.", "Keine Autoren gefunden.")}</p>
      )}
      {people.length > limit && (
        <Button onClick={() => more(limit + 12)}>
          {t("Show more", "Mehr anzeigen")}
        </Button>
      )}
    </section>
  );
}
