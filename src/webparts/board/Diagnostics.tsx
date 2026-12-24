import {installReport,releaseVersion} from "./InstallReport";
import {download} from "./Digest";
import { ChatMultipleFilled } from "@fluentui/react-icons";
import {
  Button,
  Link,
  MessageBar,
  MessageBarBody,
  Card,
  Title2,
  Subtitle2,
} from "@fluentui/react-components";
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
      data-spfxbb="4.0"
      className={css.board}
      data-theme={dark === undefined ? undefined : dark ? "dark" : "light"}
      lang={german ? "de" : "en"}
    >
      <header>
        <Link className={css.logo} href="#bb">
          <ChatMultipleFilled /> SPFxBB
        </Link>
        {demo}
      </header>
      <Title2 as="h2" block>
        {t("Board diagnostics", "Forendiagnose")} · {releaseVersion}
      </Title2>
      {error ? (
        <MessageBar role="alert" intent="error">
          <MessageBarBody>{error}</MessageBarBody>
        </MessageBar>
      ) : !report ? (
        <MessageBar role="status" intent="info">
          <MessageBarBody>{t("Checking…", "Prüfung läuft…")}</MessageBarBody>
        </MessageBar>
      ) : (
        <>
          <p>
            {t(
              "Core mode. Thread locks are not enforced.",
              "Core-Modus. Themensperren werden nicht durchgesetzt.",
            )}
          </p>
          <Button onClick={()=>download(JSON.stringify(installReport(report,demo?"demo":"sharepoint"),null,2),"SPFxBB-install-diagnostics-"+releaseVersion+".json")}>{t("Export installation diagnostics","Installationsdiagnose exportieren")}</Button>
          <small>{t("Structural report only. Review before sharing. A successful schema check is not a permission or rollout guarantee.","Nur Strukturbericht. Vor Weitergabe prüfen. Erfolgreicher Schematest ist keine Berechtigungs- oder Rolloutgarantie.")}</small>
          <Subtitle2 as="h3" block>
            Schema{" "}
            {report.version === "unknown"
              ? t("Unknown", "Unbekannt")
              : report.version}{" "}
            ·{" "}
            {report.issues.length
              ? t("Check configuration", "Konfiguration prüfen")
              : t("Checks passed", "Prüfung erfolgreich")}
          </Subtitle2>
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
              <Card appearance="outline">
                <Subtitle2 as="h3" block>
                  {p.name}
                </Subtitle2>
                {p.meta && (
                  <p>
                    {t("Permissions", "Berechtigungen")} (Low){" "}
                    {p.meta.EffectiveBasePermissions?.Low} · ReadSecurity{" "}
                    {p.meta.ReadSecurity} · WriteSecurity {p.meta.WriteSecurity}{" "}
                    · {t("Versioning", "Versionierung")}{" "}
                    {p.meta.EnableVersioning ? t("On", "An") : t("Off", "Aus")}
                  </p>
                )}
                {p.fields
                  ?.filter((f) => /^BB/.test(f.InternalName))
                  .map((f) => (
                    <div key={f.InternalName}>
                      {f.InternalName} · {f.TypeAsString}{" "}
                      {f.Indexed && "· Index"}{" "}
                      {f.EnforceUniqueValues && t("· Unique", "· Eindeutig")}
                    </div>
                  ))}
              </Card>
            </article>
          ))}
        </>
      )}
      <footer>
        <Link href="#bb">{t("Forums", "Foren")}</Link>
        <Button onClick={() => retry(n + 1)}>
          {t("Check again", "Erneut prüfen")}
        </Button>
      </footer>
    </div>
  );
}
