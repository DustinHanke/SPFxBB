import { tally } from "./CommunityHub";
import { Card, Subtitle2 } from "@fluentui/react-components";
import {
  ThumbLikeRegular,
  HeartRegular,
  LightbulbRegular,
} from "@fluentui/react-icons";
import { ToggleButton } from "@fluentui/react-components";
import { Button, MessageBar, MessageBarBody } from "@fluentui/react-components";
import * as React from "react";
import { SignalPage, latest, reactions, Signal, controlTarget } from "./model";
import { Context, controls } from "./Discover";
import css from "./Board.module.scss";
export function useCommunity(
  ctx: Context | undefined,
  id: number,
  revision: number,
) {
  const [controlsPage, admin] = React.useState<SignalPage>();
  const [feedback, react] = React.useState<SignalPage>();
  const [error, fail] = React.useState(false),
    [busy, wait] = React.useState(false),
    [reload, retry] = React.useState(0);
  const repo = ctx?.repo;
  React.useEffect(() => {
    let active = true;
    if (!id || !repo) return;
    fail(false);
    repo
      .signals(id, true)
      .then((x) => {
        if (active) admin(x);
      })
      .catch(() => {
        if (active) fail(true);
      });
    repo
      .signals(id, false)
      .then((x) => {
        if (active) react(x);
      })
      .catch(() => {
        if (active) fail(true);
      });
    return () => {
      active = false;
    };
  }, [id, repo, revision, reload]);
  async function send(
    target: string,
    value: string,
    previous?: Signal,
  ): Promise<void> {
    if (!repo || busy) return;
    wait(true);
    fail(false);
    try {
      const control = controlTarget(target);
      if(control){
        // New owner actions append records. Avoid knowingly overwriting a stale decision.
        const current=await repo.signals(id,true),latest=controls(current.rows,target);
        if(current.partial||latest?.id!==previous?.id||latest?.value!==previous?.value)throw Error("412");
        await repo.signal(id,target,value);
      }else await repo.signal(id,target,value,previous);
      const result = await repo.signals(id, control);
      if (control) admin(result);
      else react(result);
    } catch {
      fail(true);
    } finally {
      wait(false);
    }
  }
  function command(
    name: string,
    value: string,
    on: string,
    off: string,
  ): React.ReactNode {
    if (!ctx?.data.admin || !controlsPage || controlsPage.partial) return null;
    const prev = controls(controlsPage.rows, name);
    const selected = prev?.value === value;
    return (
      <Button
        type="button"
        disabled={busy}
        aria-pressed={selected}
        onClick={() => send(name, selected ? "0" : value, prev)}
      >
        {selected ? off : on}
      </Button>
    );
  }
  function panel(target: string): React.ReactNode {
    if (!ctx || !feedback) return null;
    const { t, data } = ctx;
    const rows = feedback.rows.filter((x) => x.target === target);
    const mine = rows.find((x) => x.user === data.user);
    const active = latest(rows);
    const labels = [
      t("Like", "Gefällt mir"),
      t("Thanks", "Danke"),
      t("Insightful", "Hilfreich"),
    ];
    return (
      <div className={css.actions}>
        {reactions.map((v, i) => {
          const count = active.filter((x) => x.value === v).length;
          return data.write && !feedback.partial ? (
            <ToggleButton
              appearance="subtle"
              size="small"
              icon={
                [<ThumbLikeRegular />, <HeartRegular />, <LightbulbRegular />][
                  i
                ]
              }
              key={v}
              disabled={busy}
              checked={mine?.value === v}
              onClick={() => send(target, mine?.value === v ? "" : v, mine)}
            >
              {labels[i]} · {count}
            </ToggleButton>
          ) : count ? (
            <small key={v}>
              {labels[i]} · {count}
            </small>
          ) : null;
        })}
        {target.indexOf("posts:") === 0 &&
          command(
            "answer",
            target.slice(6),
            t("Accept answer", "Als Lösung markieren"),
            t("Remove solution", "Lösung entfernen"),
          )}
      </div>
    );
  }
  const answer =
    Number(controls(controlsPage?.rows || [], "answer")?.value) || 0;
  const t = ctx?.t;
  return {
    answer,
    poll:
      feedback && ctx && t && !feedback.partial
        ? (() => {
            const target = "poll:" + id;
            const prev = feedback.rows.find(
              (x) => x.target === target && x.user === ctx.data.user,
            );
            const counts = tally(feedback.rows, target);
            return (
              <Card appearance="outline">
                <Subtitle2>{t("Community poll", "Umfrage")}</Subtitle2>
                <div className={css.actions}>
                  {["yes", "no", "abstain"].map((v, i) => (
                    <ToggleButton
                      key={v}
                      checked={prev?.value === v}
                      disabled={!ctx.data.write || busy}
                      onClick={() =>
                        send(target, prev?.value === v ? "" : v, prev)
                      }
                    >
                      {
                        [
                          t("Yes", "Ja"),
                          t("No", "Nein"),
                          t("Abstain", "Enthaltung"),
                        ][i]
                      }{" "}
                      · {counts[i]}
                    </ToggleButton>
                  ))}
                </div>
                <small>
                  {t(
                    "Votes are public. Select your vote again to withdraw it.",
                    "Stimmen sind öffentlich. Erneut wählen, um die Stimme zurückzunehmen.",
                  )}
                </small>
              </Card>
            );
          })()
        : null,
    panel,
    pin:
      t &&
      command("pin", "1", t("Pin topic", "Anheften"), t("Unpin", "Loslösen")),
    archive: t && command("archive","1",t("Archive topic","Thema archivieren"),t("Restore archived topic","Archiviertes Thema wiederherstellen")),
    archived: controlsPage?.rows && controls(controlsPage.rows,"archive")?.value==="1",
    announce: t && command("announce","1",t("Announce across board","Im gesamten Forum ankündigen"),t("Remove announcement","Ankündigung entfernen")),
    notice:
      t &&
      (error ? (
        <MessageBar role="alert" intent="error">
          <MessageBarBody>
            {t(
              "Community tools unavailable. Check list setup or permissions.",
              "Community-Funktionen nicht verfügbar. Listen und Rechte prüfen.",
            )}{" "}
            <Button onClick={() => retry((x) => x + 1)}>
              {t("Reload", "Neu laden")}
            </Button>
          </MessageBarBody>
        </MessageBar>
      ) : feedback?.partial || controlsPage?.partial ? (
        <p>
          {t(
            "Only the latest 500 entries are shown.",
            "Nur die letzten 500 Einträge werden angezeigt.",
          )}
        </p>
      ) : null),
  };
}
