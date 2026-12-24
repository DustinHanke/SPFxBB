import { Badge, Link } from "@fluentui/react-components";
import * as React from "react";
import { Snapshot, activity, unread, marker } from "./activity";
import { Translate } from "./Editor";
import css from "./Board.module.scss";
export function Stats({
  snapshot,
  forum,
  topic,
  stamp,
  t,
  scope,
  user,
}: {
  snapshot: Snapshot;
  forum: number;
  topic?: number;
  stamp: (date: string) => string;
  t: Translate;
  scope: string;
  user: number;
}): React.ReactElement {
  const stats = summaryFor(snapshot);
  const stat = topic ? stats.threads.get(topic) : stats.forums.get(forum);
  const count = (n: number): string =>
    snapshot.partial ? (n ? n + "+" : t("Unknown", "Unbekannt")) : String(n);
  return (
    <div className={css.stats}>
      {topic ? (
        <>
          {stat &&
            (!snapshot.partial || stat.last !== stat.topic) &&
            unread(marker(scope, user, topic), stat) && (
              <Badge color="brand" appearance="tint" className={css.unread}>
                {t("Unread", "Ungelesen")}
              </Badge>
            )}
          <div>
            <strong>{count(stat ? stat.posts - 1 : 0)}</strong>
            <span>
              {!snapshot.partial && stat?.posts === 2
                ? t("Reply", "Antwort")
                : t("Replies", "Antworten")}
            </span>
          </div>
        </>
      ) : (
        <>
          <div>
            <strong>{count(stat?.topics || 0)}</strong>
            <span>
              {!snapshot.partial && stat?.topics === 1
                ? t("Topic", "Thema")
                : t("Topics", "Themen")}
            </span>
          </div>
          <div>
            <strong>{count(stat?.posts || 0)}</strong>
            <span>
              {!snapshot.partial && stat?.posts === 1
                ? t("Post", "Beitrag")
                : t("Posts", "Beiträge")}
            </span>
          </div>
        </>
      )}
      <div>
        {stat ? (
          <>
            <strong>
              {topic ? (
                stat.last.author
              ) : (
                <Link
                  href={
                    "#bb/" +
                    forum +
                    "/" +
                    stat.topic.id +
                    (stat.last !== stat.topic && stat.last.id > 1
                      ? "/" + (stat.last.id - 1)
                      : "")
                  }
                >
                  {stat.topic.title}
                </Link>
              )}
            </strong>
            <span>
              {!topic && stat.last.author + " · "}
              {stamp(stat.last.created)}
            </span>
          </>
        ) : (
          <span>—</span>
        )}
      </div>
    </div>
  );
}

const cache = new WeakMap<Snapshot, ReturnType<typeof activity>>();
function summaryFor(snapshot: Snapshot): ReturnType<typeof activity> {
  const result = cache.get(snapshot) || activity(snapshot);
  cache.set(snapshot, result);
  return result;
}
