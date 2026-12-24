import { DirectoryProfile } from "./DirectoryProfile";
import { Link } from "@fluentui/react-components";
import * as React from "react";
import { Snapshot } from "./activity";
import { Repository, Entry } from "./model";
import { Translate } from "./Editor";
import css from "./Board.module.scss";
export function Author({
  item,
  repo,
  stamp,
  t,
}: {
  item: Entry;
  repo: Repository;
  stamp: (date: string) => string;
  t: Translate;
}): React.ReactElement {
  const [snapshot, set] = React.useState<Snapshot>();
  const [failed, fail] = React.useState(false);
  React.useEffect(() => {
    let active = true;
    repo
      .snapshot()
      .then((s) => {
        if (active) set(s);
      })
      .catch(() => {
        if (active) fail(true);
      });
    return () => {
      active = false;
    };
  }, [repo]);
  if (!snapshot)
    return (
      <aside role="status">
        {failed
          ? t("Activity unavailable", "Aktivität nicht verfügbar")
          : t("Loading…", "Laden…")}
      </aside>
    );
  const topics = snapshot.topics.filter((x) => x.owner === item.owner);
  const posts = snapshot.posts.filter((x) => x.owner === item.owner);
  const entries = [...topics, ...posts].sort((a, b) =>
    b.created.localeCompare(a.created),
  );
  const parents = new Map<number, typeof item | Snapshot["topics"][number]>();
  snapshot.topics.forEach((x) => parents.set(x.id, x));
  return (
    <aside className={css.profile}>
      <strong>{item.author}</strong>
      {item.owner>0&&<Link href={"#bb/person/"+item.owner}>{t("Open profile","Profil öffnen")}</Link>}
      <DirectoryProfile repo={repo} id={item.owner} name={item.author} t={t}/>
      <span>
        {snapshot.partial
          ? t("Recent activity", "Letzte Aktivitäten")
          : t("Board activity", "Forenaktivität")}{" "}
        · {topics.length} {t("topics", "Themen")} · {posts.length}{" "}
        {t("replies", "Antworten")}
      </span>
      {entries.slice(0, 5).map((x, i) => {
        const reply = posts.indexOf(x) !== -1;
        const parent = reply ? parents.get(x.parent) : x;
        if (!parent) return null;
        return (
          <span key={i}>
            <Link
              href={
                "#bb/" +
                parent.parent +
                "/" +
                parent.id +
                (reply && x.id > 1 ? "/" + (x.id - 1) : "")
              }
            >
              {parent.title}
            </Link>{" "}
            · {stamp(x.created)}
          </span>
        );
      })}
    </aside>
  );
}
