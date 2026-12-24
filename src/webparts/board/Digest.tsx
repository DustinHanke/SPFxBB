import * as React from "react";
import {
  Button,
  Link,
  MessageBar,
  MessageBarBody,
  Select,
  Field,
  Title2,
  Card,
  Subtitle2,
} from "@fluentui/react-components";
import {
  CopyRegular,
  MailRegular,
  PeopleTeamRegular,
  ShareRegular,
  ArrowDownloadRegular,
} from "@fluentui/react-icons";
import { Context } from "./Discover";
import { Snapshot, Summary } from "./activity";
import { Translate } from "./Editor";
import css from "./Board.module.scss";

export function topicUrl(topic: Summary, base = location.href): string {
  const path = "#bb/" + topic.parent + "/" + topic.id;
  let url:URL;
  try{url=new URL(base);}catch{return path;}
  if (url.protocol !== "https:" || url.username || url.password) return path;
  return url.origin + url.pathname + path;
}
export function download(text: string, name: string): void {
  const href = URL.createObjectURL(
    new Blob([text], { type: "text/plain;charset=utf-8" }),
  );
  const a = document.createElement("a");
  a.href = href;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(href), 30000);
}
export function discussionCard(topic: Summary, t: Translate, base = location.href): string {
  const url=topicUrl(topic,base);
  const body: object[] = [
    {type:"TextBlock",text:topic.title,weight:"Bolder",wrap:true},
    {type:"TextBlock",text:t("SPFxBB discussion","SPFxBB-Diskussion"),wrap:true},
  ];
  return JSON.stringify({
    "$schema":"http://adaptivecards.io/schemas/adaptive-card.json",type:"AdaptiveCard",version:"1.4",
    body,actions:url.startsWith("https://")?[{type:"Action.OpenUrl",title:t("Open discussion","Diskussion öffnen"),url}]:[]
  },null,2);
}
export function Share({
  topic,
  t,
  demo,
  base,
}: {
  topic: Summary;
  t: Translate;
  demo: boolean;
  base?:string;
}): React.ReactElement {
  const [open, toggle] = React.useState(false),
    [copy, set] = React.useState("");
  const url = topicUrl(topic,base),
    external = !demo && url.startsWith("https://");
  return (
    <>
      <Button
        icon={<ShareRegular />}
        aria-expanded={open}
        onClick={() => toggle(!open)}
      >
        {t("Share", "Teilen")}
      </Button>
      {open && (
        <div className={css.share}>
          <Button
            icon={<CopyRegular />}
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(url);
                set(t("Link copied", "Link kopiert"));
              } catch {
                set(url);
              }
            }}
          >
            {t("Copy link", "Link kopieren")}
          </Button>
          <Button icon={<ArrowDownloadRegular />} onClick={()=>download(discussionCard(topic,t,base),"SPFxBB-card-"+topic.id+".json")}>
            {t("Export Adaptive Card","Adaptive Card exportieren")}
          </Button>
          {external ? (
            <>
              <Link
                target="_blank"
                rel="noopener noreferrer"
                href={
                  "https://teams.microsoft.com/share?href=" +
                  encodeURIComponent(url)
                }
              >
                <PeopleTeamRegular /> Teams
              </Link>
              <Link
                href={
                  "mailto:?subject=" +
                  encodeURIComponent(topic.title.replace(/[\r\n]/g, " ")) +
                  "&body=" +
                  encodeURIComponent(url)
                }
              >
                <MailRegular /> E-Mail
              </Link>
            </>
          ) : (
            <span>{demo?t("Demo link only", "Nur Demo-Link"):t("Internal link only; configure the SharePoint board page.","Nur interner Link; SharePoint-Forumsseite konfigurieren.")}</span>
          )}
          {copy && <span role="status">{copy}</span>}
        </div>
      )}
    </>
  );
}
export function recent(s: Snapshot, days: number, forum: number, now: number) {
  const min = now - days * 86400000;
  const byId = new Map<
    number,
    { topic: Summary; last: Summary; count: number }
  >();
  for (const topic of s.topics)
    if (!forum || forum === topic.parent)
      byId.set(topic.id, { topic, last: topic, count: 0 });
  for (const post of s.posts) {
    const row = byId.get(post.parent);
    if (
      !row ||
      !(Date.parse(post.created) >= min && Date.parse(post.created) <= now)
    )
      continue;
    row.count++;
    if (Date.parse(post.created) > Date.parse(row.last.created))
      row.last = post;
  }
  return Array.from(byId.values())
    .filter(
      (x) =>
        Date.parse(x.last.created) >= min && Date.parse(x.last.created) <= now,
    )
    .sort((a, b) => Date.parse(b.last.created) - Date.parse(a.last.created));
}
export function Digest({
  ctx,
  s,
}: {
  ctx: Context;
  s: Snapshot;
}): React.ReactElement {
  const { t, stamp, data } = ctx;
  const [days, range] = React.useState(7),
    [forum, select] = React.useState(0);
  const rows = recent(s, days, forum, Date.now()).filter((x) =>
    data.forums.some((f) => f.id === x.topic.parent),
  );
  const title =
    t("Activity digest", "Aktivitätsübersicht") +
    " · " +
    days +
    t(" days", " Tage");
  const note = t(
    "Limited to the recent activity window.",
    "Auf den aktuellen Ausschnitt begrenzt.",
  );
  return (
    <section>
      <Title2 as="h2" block>
        {t("Activity digest", "Aktivitätsübersicht")}
      </Title2>
      <div className={css.filters}>
        <Field label={t("Period", "Zeitraum")}>
          <Select
            value={String(days)}
            onChange={(e) => range(Number(e.target.value))}
          >
            {[1, 7, 30].map((n) => (
              <option key={n} value={n}>
                {n === 1 ? "24 h" : n + t(" days", " Tage")}
              </option>
            ))}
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
        <Button
          disabled={!rows.length}
          icon={<ArrowDownloadRegular />}
          onClick={() =>
            download(
              [
                title,
                s.partial ? note : "",
                ...rows.map(
                  (x) =>
                    x.topic.title +
                    "\n" +
                    stamp(x.last.created) +
                    " · " +
                    x.last.author +
                    " · " +
                    x.count +
                    " " +
                    t("replies", "Antworten") +
                    "\n" +
                    topicUrl(x.topic,ctx.shareBase),
                ),
              ].join("\n\n"),
              "SPFxBB-" + days + "d.txt",
            )
          }
        >
          {t("Download digest", "Übersicht herunterladen")}
        </Button>
      </div>
      {s.partial && (
        <MessageBar>
          <MessageBarBody>{note}</MessageBarBody>
        </MessageBar>
      )}
      <Subtitle2 as="h3" block>
        {rows.length} {t("active topics", "aktive Themen")}
      </Subtitle2>
      <div className={css.directory}>
        {rows.map(({ topic, last, count }) => (
          <Card appearance="outline" key={topic.id}>
            <Link href={"#bb/" + topic.parent + "/" + topic.id}>
              {topic.title}
            </Link>
            <span>
              {count} {t("replies in period", "Antworten im Zeitraum")}
            </span>
            <small>
              {stamp(last.created)} · {last.author}
            </small>
          </Card>
        ))}
      </div>
    </section>
  );
}
