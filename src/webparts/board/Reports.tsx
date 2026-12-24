import { FlagRegular } from "@fluentui/react-icons";
import {
  Button,
  Link,
  Field,
  Textarea,
  MessageBar,
  MessageBarBody,
  Card,
  Checkbox, Select,
  Subtitle2,
} from "@fluentui/react-components";
import * as React from "react";
import { Context } from "./Discover";
import { Report, ReportPage, Entry, ReportDisposition } from "./model";
import css from "./Board.module.scss";
export function Flag({
  ctx,
  topic,
  reply,
}: {
  ctx: Context;
  topic: number;
  reply: number;
}): React.ReactElement {
  const [state, set] = React.useState("idle");
  const { t, repo } = ctx;
  async function send(e: React.FormEvent<HTMLFormElement>): Promise<void> {
    e.preventDefault();
    const reason = String(new FormData(e.currentTarget).get("reason"));
    set("sending");
    try {
      await repo.report(topic, reply, reason);
      set("sent");
    } catch {
      set("error");
    }
  }
  if (state === "sent")
    return (
      <MessageBar role="status" intent="info">
        <MessageBarBody>
          {t("Report submitted", "Meldung gesendet")}
        </MessageBarBody>
      </MessageBar>
    );
  if (state === "idle")
    return (
      <Button
        size="small"
        appearance="subtle"
        icon={<FlagRegular />}
        className={css.flag}
        onClick={() => set("form")}
      >
        {t("Report", "Melden")}
      </Button>
    );
  return (
    <form onSubmit={send}>
      <Field label={t("Reason for reporting", "Grund der Meldung")}>
        <Textarea required name="reason" maxLength={500} />
      </Field>
      <Button type="submit" disabled={state === "sending"} appearance="primary">
        {t("Send report", "Meldung senden")}
      </Button>
      <Button
        disabled={state === "sending"}
        type="button"
        onClick={() => set("idle")}
      >
        {t("Cancel", "Abbrechen")}
      </Button>
      {state === "error" && (
        <MessageBar role="alert" intent="error">
          <MessageBarBody>
            {t("Report failed", "Meldung fehlgeschlagen")}
          </MessageBarBody>
        </MessageBar>
      )}
    </form>
  );
}
export function Queue({ ctx }: { ctx: Context }): React.ReactElement {
  const { t, stamp, repo } = ctx;
  const [page, set] = React.useState<ReportPage>(),
    [topics, parents] = React.useState<Entry[]>([]),
    [before, move] = React.useState<number>(),
    [revision, reload] = React.useState(0);
  const [failed, fail] = React.useState(false),
    [busy, wait] = React.useState(false);
  const [filter,choose]=React.useState("all"),[selection,select]=React.useState<number[]>([]),[disposition,setDisposition]=React.useState<ReportDisposition>("reviewed"),[result,setResult]=React.useState("");
  const rows=(page?.rows||[]).filter(r=>filter==="all"||filter==="open"&&!r.closed||filter==="closed"&&r.closed).sort((a,b)=>Number(a.closed)-Number(b.closed)||a.created.localeCompare(b.created)||a.id-b.id);
  React.useEffect(() => {
    let active = true;
    fail(false);
    async function load(): Promise<void> {
      const res = await repo.reports(before);
      const data = await repo.topics(
        Array.from(
          new Set(
            res.rows
              .map((x) => x.topic)
              .filter((x) => Number.isSafeInteger(x) && x > 0),
          ),
        ),
      );
      if (active) {
        set(res);
        parents(data);
      }
    }
    load().catch(() => {
      if (active) fail(true);
    });
    return () => {
      active = false;
    };
  }, [revision, before, repo]);
  async function resolve(row: Report): Promise<void> {
    wait(true);
    try {
      await repo.resolve(row, row.closed?"reopen":disposition);
      reload((x) => x + 1);
    } catch {
      fail(true);
    } finally {
      wait(false);
    }
  }
  async function bulk():Promise<void>{if(busy)return;wait(true);let ok=0,bad=0;setResult("");for(const row of rows.filter(r=>!r.closed&&selection.indexOf(r.id)>=0)){try{await repo.resolve(row,disposition);ok++;}catch{bad++;}}select([]);setResult(t("Reviewed","Geprüft")+": "+ok+" · "+t("Failed or changed","Fehlgeschlagen oder geändert")+": "+bad);reload(n=>n+1);wait(false);}
  return (
    <section>
      <Subtitle2 as="h3" block>
        {t("Moderation reports", "Meldungen")}
      </Subtitle2>
      {failed && (
        <MessageBar role="alert" intent="error">
          <MessageBarBody>
            {t(
              "Unable to access reports.",
              "Zugriff auf Meldungen fehlgeschlagen.",
            )}{" "}
            <Button onClick={() => reload((x) => x + 1)}>
              {t("Reload", "Neu laden")}
            </Button>
          </MessageBarBody>
        </MessageBar>
      )}
      <div className={css.filters}><Field label={t("Report filter","Meldungsfilter")}><Select value={filter} onChange={(_,d)=>{choose(d.value);select([]);}}><option value="all">{t("All reports","Alle Meldungen")}</option><option value="open">{t("Open reports","Offene Meldungen")}</option><option value="closed">{t("Reviewed reports","Geprüfte Meldungen")}</option></Select></Field><Field label={t("Review disposition","Prüfergebnis")}><Select value={disposition} onChange={(_,d)=>setDisposition(d.value as ReportDisposition)}><option value="reviewed">{t("Record reviewed","Prüfung erfassen")}</option><option value="dismissed">{t("Dismissed","Abgewiesen")}</option><option value="actioned">{t("Action recorded","Maßnahme erfasst")}</option></Select></Field><Button disabled={busy||!selection.length} onClick={()=>void bulk()}>{t("Review selected reports","Ausgewählte Meldungen prüfen")}</Button></div>
      {result&&<p role="status">{result}</p>}<small>{t("Open reports first, oldest first on this page. Reviews do not remove content.","Offene Meldungen zuerst, älteste auf dieser Seite zuerst. Prüfungen löschen keine Inhalte.")}</small>
      {page && !rows.length && <p>{t("No reports", "Keine Meldungen")}</p>}
      {rows.map((row) => {
        const topic = topics.find((x) => x.id === row.topic);
        return (
          <article key={row.id}>
            <Card appearance="outline">
              <header>
                {topic ? (
                  <Link
                    href={
                      "#bb/" +
                      topic.parent +
                      "/" +
                      topic.id +
                      (row.reply ? "/" + (row.reply - 1) : "")
                    }
                  >
                    {topic.title}
                  </Link>
                ) : (
                  t("Unavailable", "Nicht verfügbar")
                )}
                <time>
                  {row.author} · {stamp(row.created)}
                </time>
                {row.closed ? (
                  <><small>{row.disposition==="dismissed"?t("Dismissed","Abgewiesen"):row.disposition==="actioned"?t("Action recorded","Maßnahme erfasst"):t("Reviewed", "Geprüft")}</small><Button disabled={busy} onClick={()=>void resolve(row)}>{t("Reopen report","Meldung erneut öffnen")}</Button></>
                ) : (
                  <><Checkbox disabled={busy} checked={selection.indexOf(row.id)>=0} label={t("Select report","Meldung auswählen")+" #"+row.id} onChange={(_,d)=>select(old=>d.checked===true?old.concat(row.id):old.filter(x=>x!==row.id))}/><Button disabled={busy} onClick={() => resolve(row)}>{t("Mark reviewed", "Als geprüft markieren")}</Button></>
                )}
              </header>
              <p>{row.reason}</p>
            </Card>
          </article>
        );
      })}
      <footer>
        {before && (
          <Button onClick={() => {select([]);move(undefined)}}>
            {t("Most recent", "Neueste")}
          </Button>
        )}
        {page?.next && (
          <Button onClick={() => {select([]);move(page.next)}}>
            {t("Older", "Ältere")}
          </Button>
        )}
      </footer>
    </section>
  );
}
