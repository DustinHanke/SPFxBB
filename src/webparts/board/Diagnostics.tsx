import * as React from "react";
import { Repository } from "./model";
import { SchemaReport } from "./schema";
import { explain } from "./errors";
import css from "./Board.module.scss";
export function Diagnostics({
  repo,
  german,
  demo,
  dark,
}: {
  repo: Repository;
  german: boolean;
  demo?: React.ReactNode;
  dark?: boolean;
}): React.ReactElement {
  const t = (en: string, de: string): string => (german ? de : en);
  const [report, set] = React.useState<SchemaReport>(),
    [error, fail] = React.useState(""),
    [n, retry] = React.useState(0);
  React.useEffect(() => {
    let active = true;
    set(undefined);
    fail("");
    void repo
      .schema()
      .then((r) => {
        if (active) set(r);
      })
      .catch((e) => {
        if (active) fail(explain(e, t));
      });
    return () => {
      active = false;
    };
  }, [repo, n, german]);
  return (
    <div
      data-spfxbb="1.1"
      className={css.board}
      data-theme={dark === undefined ? undefined : dark ? "dark" : "light"}
      lang={german ? "de" : "en"}
    >
      <header>
        <a className={css.logo} href="#bb">
          ◫ SPFxBB
        </a>
        {demo}
      </header>
      <h2>{t("Board diagnostics", "Forendiagnose")}</h2>
      {error ? (
        <p role="alert">{error}</p>
      ) : !report ? (
        <p role="status">{t("Checking…", "Prüfung läuft…")}</p>
      ) : (
        <>
          <p>
            {t(
              "Core mode. Thread locks are not enforced.",
              "Core-Modus. Themensperren werden nicht durchgesetzt.",
            )}
          </p>
          <h3>
            Schema{" "}
            {report.version === "unknown"
              ? t("Unknown", "Unbekannt")
              : report.version}{" "}
            ·{" "}
            {report.issues.length
              ? t("Check configuration", "Konfiguration prüfen")
              : t("Checks passed", "Prüfung erfolgreich")}
          </h3>
          {report.issues.map((issue, i) => (
            <p key={i}>
              <strong>
                {issue.severity === "error"
                  ? t("Error", "Fehler")
                  : t("Warning", "Warnung")}{" "}
                · {issue.list} {issue.field}
              </strong>{" "}
              — {explain(Error(issue.code), t)}
            </p>
          ))}
          {report.probes.map((p) => (
            <article key={p.name}>
              <h3>{p.name}</h3>
              {p.meta && (
                <p>
                  {t("Permissions", "Berechtigungen")} (Low){" "}
                  {p.meta.EffectiveBasePermissions?.Low} · ReadSecurity{" "}
                  {p.meta.ReadSecurity} · WriteSecurity {p.meta.WriteSecurity} ·{" "}
                  {t("Versioning", "Versionierung")}{" "}
                  {p.meta.EnableVersioning ? "✓" : "–"}
                </p>
              )}
              {p.fields
                ?.filter((f) => /^BB/.test(f.InternalName))
                .map((f) => (
                  <div key={f.InternalName}>
                    {f.InternalName} · {f.TypeAsString} {f.Indexed && "· Index"}{" "}
                    {f.EnforceUniqueValues && t("· Unique", "· Eindeutig")}
                  </div>
                ))}
            </article>
          ))}
        </>
      )}
      <footer>
        <a href="#bb">{t("Forums", "Foren")}</a>
        <button onClick={() => retry(n + 1)}>
          {t("Check again", "Erneut prüfen")}
        </button>
      </footer>
    </div>
  );
}
