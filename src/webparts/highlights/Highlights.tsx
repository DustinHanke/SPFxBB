import * as React from "react";
import { Button, Card, FluentProvider, Link, MessageBar, MessageBarBody,
  Spinner, Subtitle2, Text, Theme, webDarkTheme, webLightTheme, makeStyles, tokens
} from "@fluentui/react-components";
import { ArrowClockwiseRegular } from "@fluentui/react-icons";
import type { Repository } from "../board/model";
import { topicName } from "../board/CommunityHub";
import { explain } from "../board/errors";
import { boardPage, highlights, HighlightsResult, modeOf, countOf } from "./highlightModel";

interface Props {
  repo: Repository;
  web: string;
  page: string;
  mode: string;
  count: number;
  forumId?: number;
  german: boolean;
  dark?: boolean;
  theme?: Theme;
  // Only the standalone demo passes this flag; the production web part never does.
  demo?: boolean;
}
const useStyles = makeStyles({
  list: { display: "grid", rowGap: tokens.spacingVerticalS, paddingLeft: 0, listStyleType: "none", margin: 0 },
  head: { display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", columnGap: tokens.spacingHorizontalS },
  card: { minWidth: 0, overflowWrap: "anywhere", rowGap: tokens.spacingVerticalXS },
  panel: { display: "grid", rowGap: tokens.spacingVerticalM },
});
export function Highlights(props: Props): React.ReactElement {
  const { repo, german, page, web, demo } = props;
  const mode = modeOf(props.mode);
  const count = countOf(props.count);
  const target = demo ? "" : boardPage(page, web);
  const validForum = props.forumId === undefined || (Number.isSafeInteger(props.forumId) && props.forumId >= 0);
  const configured = target !== undefined && validForum;
  const t = (en: string, de: string): string => german ? de : en;
  const forumId = Number.isSafeInteger(props.forumId) && props.forumId! > 0 ? props.forumId! : 0;
  const title = mode === "knowledge" ? t("Guides and solution candidates","Anleitungen und Lösungskandidaten") : mode === "active" ? t("Most discussed recently", "Zuletzt meistdiskutiert")
    : mode === "questions" ? t("Questions without an accepted answer", "Fragen ohne akzeptierte Lösung")
    : t("Latest discussions", "Aktuelle Diskussionen");
  const [view, set] = React.useState<{ loading: boolean; data?: HighlightsResult; error?: unknown }>({loading: true});
  const [tick, reload] = React.useState(0);
  const styles = useStyles();
  React.useEffect(() => {
    let current = true;
    set({loading: configured});
    if (configured) {
      void Promise.all([repo.open(), repo.snapshot(), (mode === "questions" || mode === "knowledge") ? repo.signals(0, true) : Promise.resolve(undefined)])
        .then(([data, snapshot, controls]) => {
          if (current) set({loading:false, data: highlights(snapshot, data.forums, mode, count, controls, forumId)});
        }).catch((error: unknown) => { if (current) set({loading:false, error}); });
    }
    return () => { current = false; };
  }, [repo, mode, count, target, tick, configured, forumId]);
  return <FluentProvider theme={props.theme ?? (props.dark ? webDarkTheme : webLightTheme)} lang={german ? "de" : "en"}>
    <section aria-label={title} className={styles.panel}>
      <div className={styles.head}>
        <Subtitle2 as="h2">{title}</Subtitle2>
        {configured && <Button appearance="subtle" icon={<ArrowClockwiseRegular />}
          aria-label={t("Refresh highlights", "Übersicht aktualisieren")} disabled={view.loading}
          onClick={() => reload(x => x + 1)} />}
      </div>
      {!configured ? <MessageBar intent="warning"><MessageBarBody>{!validForum ? t("Configure a valid forum ID.", "Eine gültige Foren-ID konfigurieren.") : t("Configure the forum's Site Pages URL in this web part's settings.", "Die URL der Forumsseite in den Webpart-Einstellungen konfigurieren.")}</MessageBarBody></MessageBar>
        : view.loading ? <Spinner label={t("Loading discussions", "Diskussionen werden geladen")} size="small" />
        : view.error ? <MessageBar intent="error"><MessageBarBody>{explain(view.error instanceof Error ? view.error : new Error("Unknown"), t)}</MessageBarBody></MessageBar>
        : view.data && <>
          {view.data.statusUnknown ? <MessageBar intent="warning"><MessageBarBody>{t("Answer status is incomplete; open questions cannot be identified safely.", "Lösungsstatus ist unvollständig; offene Fragen können nicht zuverlässig ermittelt werden.")}</MessageBarBody></MessageBar> :
            <>
              {view.data.partial && <MessageBar><MessageBarBody>{t("Limited recent window; older discussions may be missing and reply counts are minimums.", "Begrenzter aktueller Zeitraum; ältere Diskussionen können fehlen und Antwortzahlen sind Mindestwerte.")}</MessageBarBody></MessageBar>}
              {view.data.rows.length ? <ul className={styles.list}>{view.data.rows.map(row => <li key={row.topic.id}>
                <Card appearance="outline" className={styles.card}>
                  <Link href={target + "#bb/" + row.topic.parent + "/" + row.topic.id}>{topicName(row.topic.title)}</Link>
                  <Text size={200}>{row.forum.title} · {row.last.author} · {new Date(row.last.created).toLocaleDateString(german ? "de-DE" : "en-GB")}</Text>
                  <Text size={200}>{row.replies}{view.data!.partial ? "+" : ""} {t("replies in window", "Antworten im Zeitraum")}</Text>
                </Card>
              </li>)}</ul> : <Text>{t("No matching discussions in the recent window.", "Keine passenden Diskussionen im aktuellen Zeitraum.")}</Text>}
            </>}
          <Link href={target + "#bb"}>{t("Open forum", "Forum öffnen")}</Link>
        </>}
    </section>
  </FluentProvider>;
}
