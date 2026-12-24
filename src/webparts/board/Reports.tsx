import { FlagRegular } from "@fluentui/react-icons";
import {
  Button,
  Link,
  Field,
  Textarea,
  MessageBar,
  MessageBarBody,
  Card,
  Subtitle2,
} from "@fluentui/react-components";
import * as React from "react";
import { Context } from "./Discover";
import { Report, ReportPage, Entry } from "./model";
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
      await repo.resolve(row);
      reload((x) => x + 1);
    } catch {
      fail(true);
    } finally {
      wait(false);
    }
  }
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
      {page && !page.rows.length && <p>{t("No reports", "Keine Meldungen")}</p>}
      {page?.rows.map((row) => {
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
                  <small>{t("Reviewed", "Geprüft")}</small>
                ) : (
                  <Button disabled={busy} onClick={() => resolve(row)}>
                    {t("Mark reviewed", "Als geprüft markieren")}
                  </Button>
                )}
              </header>
              <p>{row.reason}</p>
            </Card>
          </article>
        );
      })}
      <footer>
        {before && (
          <Button onClick={() => move(undefined)}>
            {t("Most recent", "Neueste")}
          </Button>
        )}
        {page?.next && (
          <Button onClick={() => move(page.next)}>
            {t("Older", "Ältere")}
          </Button>
        )}
      </footer>
    </section>
  );
}
