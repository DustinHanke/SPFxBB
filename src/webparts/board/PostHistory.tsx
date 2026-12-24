import { HistoryRegular } from "@fluentui/react-icons";
import {
  Button,
  Field,
  Select,
  MessageBar,
  MessageBarBody,
  Accordion,
  AccordionItem,
  AccordionHeader,
  AccordionPanel,
  Subtitle2,
} from "@fluentui/react-components";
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
      <Field label={label}>
        <Select
          value={String(value)}
          onChange={(e) => select(Number(e.target.value))}
        >
          {rows.map((r, i) => (
            <option key={i} value={i}>
              {r.label} · {r.editor} · {stamp(r.modified)}
            </option>
          ))}
        </Select>
      </Field>
    );
  }
  return (
    <div className={css.history}>
      <Button
        size="small"
        appearance="subtle"
        icon={<HistoryRegular />}
        type="button"
        aria-expanded={open}
        onClick={() => toggle(!open)}
      >
        {t("History", "Verlauf")}
      </Button>
      {open && (
        <section>
          <Subtitle2 as="h3" block>
            {t("Version history", "Versionsverlauf")}
          </Subtitle2>
          {error ? (
            <MessageBar role="alert" intent="error">
              <MessageBarBody>{error}</MessageBarBody>
            </MessageBar>
          ) : !page ? (
            <MessageBar role="status" intent="info">
              <MessageBarBody>{t("Loading…", "Laden…")}</MessageBarBody>
            </MessageBar>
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
              {rows[from]&&rows[to]&&kind==="topics"&&<>
                {rows[from].title!==undefined&&rows[to].title!==undefined&&rows[from].title!==rows[to].title&&
                  <p>{t("Title changed","Titel geändert")}: {rows[from].title} → {rows[to].title}</p>}
                {rows[from].parent!==undefined&&rows[to].parent!==undefined&&rows[from].parent!==rows[to].parent&&
                  <p>{t("Forum ID changed","Foren-ID geändert")}: {rows[from].parent} → {rows[to].parent}</p>}
              </>}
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
                    <p>{t("No text changes", "Keine Textänderungen")}</p>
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
                <Accordion collapsible>
                  <AccordionItem value="expand">
                    <AccordionHeader>
                      {t("Full text", "Volltext")}
                    </AccordionHeader>
                    <AccordionPanel>
                      <pre>{rows[to].text}</pre>
                    </AccordionPanel>
                  </AccordionItem>
                </Accordion>
              )}
            </>
          )}
        </section>
      )}
    </div>
  );
}
