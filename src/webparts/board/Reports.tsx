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
      <small role="status">{t("Report submitted", "Meldung gesendet")}</small>
    );
  if (state === "idle")
    return (
      <button className={css.flag} onClick={() => set("form")}>
        {t("Report", "Melden")}
      </button>
    );
  return (
    <form onSubmit={send}>
      <label>
        {t("Reason for reporting", "Grund der Meldung")}
        <textarea required name="reason" maxLength={500} />
      </label>
      <button disabled={state === "sending"} className={css.primary}>
        {t("Send report", "Meldung senden")}
      </button>
      <button
        disabled={state === "sending"}
        type="button"
        onClick={() => set("idle")}
      >
        {t("Cancel", "Abbrechen")}
      </button>
      {state === "error" && (
        <p role="alert">{t("Report failed", "Meldung fehlgeschlagen")}</p>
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
      <h3>{t("Moderation reports", "Meldungen")}</h3>
      {failed && (
        <p role="alert">
          {t(
            "Unable to access reports.",
            "Zugriff auf Meldungen fehlgeschlagen.",
          )}{" "}
          <button onClick={() => reload((x) => x + 1)}>
            {t("Reload", "Neu laden")}
          </button>
        </p>
      )}
      {page && !page.rows.length && <p>{t("No reports", "Keine Meldungen")}</p>}
      {page?.rows.map((row) => {
        const topic = topics.find((x) => x.id === row.topic);
        return (
          <article key={row.id}>
            <header>
              {topic ? (
                <a
                  href={
                    "#bb/" +
                    topic.parent +
                    "/" +
                    topic.id +
                    (row.reply ? "/" + (row.reply - 1) : "")
                  }
                >
                  {topic.title}
                </a>
              ) : (
                t("Unavailable", "Nicht verfügbar")
              )}
              <time>
                {row.author} · {stamp(row.created)}
              </time>
              {row.closed ? (
                <small>{t("Reviewed", "Geprüft")}</small>
              ) : (
                <button disabled={busy} onClick={() => resolve(row)}>
                  {t("Mark reviewed", "Als geprüft markieren")}
                </button>
              )}
            </header>
            <p>{row.reason}</p>
          </article>
        );
      })}
      <footer>
        {before && (
          <button onClick={() => move(undefined)}>
            {t("Most recent", "Neueste")}
          </button>
        )}
        {page?.next && (
          <button onClick={() => move(page.next)}>
            {t("Older", "Ältere")}
          </button>
        )}
      </footer>
    </section>
  );
}
