import * as React from "react";
import { HistoryPage, Kind, Repository, Entry } from "./model";
import { Translate } from "./Editor";
import { explain } from "./errors";
import css from "./Board.module.scss";

export function diff(
  before: string,
  after: string,
): { added: string[]; removed: string[]; whole: boolean } {
  const a = before ? before.split("\n") : [],
    b = after ? after.split("\n") : [];
  // Bound memory even for adversarial newline-heavy input.
  const width = b.length + 1,
    cells = (a.length + 1) * width;
  if (cells > 250000) return { removed: a, added: b, whole: true };
  const lengths = new Uint32Array(cells),
    removed: string[] = [],
    added: string[] = [];
  for (let i = a.length - 1; i >= 0; i--)
    for (let j = b.length - 1; j >= 0; j--) {
      const k = i * width + j;
      lengths[k] =
        a[i] === b[j]
          ? 1 + lengths[k + width + 1]
          : Math.max(lengths[k + 1], lengths[k + width]);
    }
  let i = 0,
    j = 0;
  while (i < a.length || j < b.length) {
    const k = i * width + j;
    if (i < a.length && j < b.length && a[i] === b[j]) {
      i++;
      j++;
    } else if (
      j === b.length ||
      (i < a.length && lengths[k + width] >= lengths[k + 1])
    )
      removed.push(a[i++]);
    else added.push(b[j++]);
  }
  return { added, removed, whole: false };
}
export function PostHistory({
  repo,
  item,
  kind,
  t,
  stamp,
}: {
  repo: Repository;
  item: Entry;
  kind: Kind;
  t: Translate;
  stamp: (date: string) => string;
}): React.ReactElement {
  const [open, toggle] = React.useState(false),
    [page, set] = React.useState<HistoryPage>(),
    [error, fail] = React.useState("");
  const [from, left] = React.useState(1),
    [to, right] = React.useState(0);
  React.useEffect(() => {
    let active = true;
    if (open) {
      fail("");
      set(undefined);
      void repo
        .versions(kind, item.id)
        .then((result) => {
          if (active) set(result);
        })
        .catch((e) => {
          if (active) fail(explain(e, t));
        });
    }
    return () => {
      active = false;
    };
  }, [open, repo, kind, item.id]);
  const rows = page?.rows || [];
  const change = React.useMemo(
    () =>
      rows[from] && rows[to] ? diff(rows[from].text, rows[to].text) : undefined,
    [rows, from, to],
  );
  function choose(
    label: string,
    value: number,
    select: (n: number) => void,
  ): React.ReactElement {
    return (
      <label>
        {label}
        <select value={value} onChange={(e) => select(Number(e.target.value))}>
          {rows.map((r, i) => (
            <option key={i} value={i}>
              {r.label} · {r.editor} · {stamp(r.modified)}
            </option>
          ))}
        </select>
      </label>
    );
  }
  return (
    <div className={css.history}>
      <button type="button" aria-expanded={open} onClick={() => toggle(!open)}>
        {t("History", "Verlauf")}
      </button>
      {open && (
        <section>
          <h3>{t("Version history", "Versionsverlauf")}</h3>
          {error ? (
            <p role="alert">{error}</p>
          ) : !page ? (
            <p role="status">{t("Loading…", "Laden…")}</p>
          ) : !rows.length ? (
            <p>{t("No versions available.", "Keine Versionen verfügbar.")}</p>
          ) : (
            <>
              {page.more && (
                <p>
                  {t(
                    "Showing the first 50 versions.",
                    "Die ersten 50 Versionen werden angezeigt.",
                  )}
                </p>
              )}
              {rows.length > 1 && choose(t("From", "Von"), from, left)}
              {choose(t("Version", "Version"), to, right)}
              {change && (
                <>
                  {change.whole && (
                    <p>
                      {t(
                        "Long comparison. Full texts shown.",
                        "Langer Vergleich. Volltexte werden angezeigt.",
                      )}
                    </p>
                  )}
                  {!change.removed.length && !change.added.length && (
                    <p>{t("No changes", "Keine Änderungen")}</p>
                  )}
                  {change.removed.length > 0 && (
                    <pre>
                      <del>{"− " + change.removed.join("\n− ")}</del>
                    </pre>
                  )}
                  {change.added.length > 0 && (
                    <pre>
                      <ins>{"+ " + change.added.join("\n+ ")}</ins>
                    </pre>
                  )}
                </>
              )}
              {rows[to] && (
                <details>
                  <summary>{t("Full text", "Volltext")}</summary>
                  <pre>{rows[to].text}</pre>
                </details>
              )}
            </>
          )}
        </section>
      )}
    </div>
  );
}
