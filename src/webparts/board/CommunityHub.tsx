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
  const { t, stamp } = ctx;
  const [query, filter] = React.useState(""),
    [limit, more] = React.useState(12);
  const people = contributors(s).filter(
    (a) => a[0].author.toLowerCase().indexOf(query.trim().toLowerCase()) >= 0,
  );
  return (
    <section>
      <Title2 as="h2" block>
        {t("Active contributors", "Aktive Autoren")}
      </Title2>
      <p>
        {t(
          "Based on up to 200 recent topics and 200 replies to those topics.",
          "Basis sind bis zu 200 aktuelle Themen und 200 Antworten zu diesen Themen.",
        )}
      </p>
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
          return (
            <Card key={person.owner} appearance="outline">
              <Persona
                name={person.author}
                avatar={{ color: "colorful" }}
                secondaryText={stamp(person.created)}
              />
              <div>
                <Badge appearance="tint">
                  {count} {t("topics", "Themen")}
                </Badge>{" "}
                <Badge appearance="tint" color="informative">
                  {rows.length - count} {t("replies", "Antworten")}
                </Badge>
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
