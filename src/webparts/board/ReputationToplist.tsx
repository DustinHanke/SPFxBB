import { rankTitle } from "./PublicProfile";
import * as React from "react";
import { Badge, Button, Card, Field, Link, MessageBar, MessageBarBody, Persona, Select, Spinner, Text, Title2, Subtitle2 } from "@fluentui/react-components";
import { ArrowClockwiseRegular } from "@fluentui/react-icons";
import type { Context } from "./Discover";
import type { Snapshot } from "./activity";
import { buildReputation, rankScores, ReputationResult } from "./ReputationScore";
import { explain } from "./errors";
import css from "./Board.module.scss";

export function ReputationToplist({ctx,s}:{ctx:Context;s:Snapshot}):React.ReactElement{
 const {repo,data,t}=ctx;
 const [result,set]=React.useState<ReputationResult>(),[error,fail]=React.useState(""),[tick,refresh]=React.useState(0);
 const [mode,choose]=React.useState<"points"|"helpful">("points"),[limit,more]=React.useState(20);
 const forumIds=data.forums.map(f=>f.id),catalog=forumIds.join(",");
 React.useEffect(()=>{
  let active=true;set(undefined);fail("");
  void buildReputation(repo,s,forumIds).then(value=>{if(active)set(value)}).catch(e=>{if(active)fail(explain(e as Error,t));});
  return()=>{active=false};
 },[repo,s,catalog,tick]);
 const rows=rankScores(result?.scores||[],mode),me=rows.find(row=>row.user===data.user);
 return <section aria-label={t("Contributor reputation","Autoren-Reputation")}>
  <Title2 as="h2" block>{t("Reputation toplist","Reputations-Topliste")}</Title2>
  <div className={css.actions}>
   <Link href="#bb/people">{t("Contributor directory","Autorenverzeichnis")}</Link>
   <Button icon={<ArrowClockwiseRegular/>} disabled={!result&&!error} onClick={()=>refresh(n=>n+1)}>{t("Refresh reputation","Reputation aktualisieren")}</Button>
  </div>
  <p>{t("Recognize helpful community contributions. +1 for each current helpful article vote or thoughtful/thanks post reaction received; +3 for an accepted answer. Your own votes and answers you accepted for yourself do not count; likes and withdrawn votes earn zero.","Hilfreiche Community-Beiträge anerkennen. +1 für jede aktuelle hilfreiche Artikelbewertung oder erhaltene Hilfreich-/Danke-Reaktion; +3 für eine akzeptierte Lösung. Eigene Stimmen und selbst angenommene Antworten zählen nicht; Likes und zurückgezogene Stimmen ergeben null Punkte.")}</p>
  <Text size={200}>{t("Calculated on demand from existing visible source records, not an editable points balance or an employee performance score. Article votes credit the accepted-answer author, or the guide author when no answer is selected.","Bei Bedarf aus sichtbaren Originaleinträgen berechnet, kein editierbares Punktekonto oder Mitarbeiterleistungswert. Artikelbewertungen zählen für den Lösungsautor, sonst für den Anleitungsautor.")}</Text>
  <Field label={t("Sort toplist by","Topliste sortieren nach")}>
   <Select value={mode} onChange={(_,choice)=>{choose(choice.value==="helpful"?"helpful":"points");more(20);}}>
    <option value="points">{t("Reputation points","Reputationspunkte")}</option>
    <option value="helpful">{t("Helpful and thanks votes","Hilfreich- und Danke-Stimmen")}</option>
   </Select>
  </Field>
  {error?<MessageBar intent="error"><MessageBarBody>{error}</MessageBarBody></MessageBar>:!result?<Spinner label={t("Checking current votes and article revisions…","Aktuelle Stimmen und Artikelversionen werden geprüft…")}/>:<>
   <MessageBar intent={result.partial?"warning":"info"}><MessageBarBody>
    {t("Recent observed window: up to 200 topics and replies each, 500 control/reaction rows each, and 20 article sources checked.","Aktueller Ausschnitt: je bis zu 200 Themen und Antworten, 500 Steuerungs-/Reaktionszeilen und 20 geprüfte Artikelquellen.")}
    {" "}{result.partial?t("Incomplete window: omitted sources may change positions. Scores are observed minimums, not an all-time ranking.","Unvollständiger Ausschnitt: fehlende Quellen können Positionen ändern. Punkte sind erfasste Mindestwerte, keine Gesamtrangliste."):t("These scores describe the observed sources at refresh.","Punkte beschreiben die beim Aktualisieren erfassten Quellen.")}
   </MessageBarBody></MessageBar>
   <Text size={200}>{result.verifiedArticles} {t("article revisions checked","Artikelversionen geprüft")} · {result.skippedArticles} {t("not verified","nicht verifiziert")}</Text>
   {me&&<Subtitle2 block>{t("Your observed position","Deine erfasste Position")}: #{me.rank} · {me.points} {t("points","Punkte")}</Subtitle2>}
   {!rows.length?<p>{t("No eligible recognition in this window yet.","Noch keine anrechenbare Anerkennung in diesem Ausschnitt.")}</p>:
    <div className={css.directory}>
     {rows.slice(0,limit).map(row=><Card appearance="outline" key={row.user}>
      <div className={css.actions}>
       <Badge color="brand" appearance="tint">#{row.rank}</Badge>
       {row.user===data.user&&<Badge appearance="tint">{t("You","Du")}</Badge>}
       {rankTitle(row.points,ctx.ranks)&&<Badge color="success" appearance="tint">{rankTitle(row.points,ctx.ranks)}</Badge>}
      </div>
      <Persona name={row.name} secondaryText={"#"+row.user} avatar={{color:"colorful"}}/>
      <Link href={"#bb/person/"+row.user}>{t("Open profile","Profil öffnen")}</Link>
      <Subtitle2>{row.points} {t("reputation points","Reputationspunkte")}</Subtitle2>
      <Text>{row.helpful} {t("helpful article votes","hilfreiche Artikelstimmen")}</Text>
      <Text>{row.reactions} {t("insightful/thanks reactions","Hilfreich-/Danke-Reaktionen")}</Text>
      <Text>{row.accepted} {t("accepted answers","akzeptierte Lösungen")}</Text>
     </Card>)}
    </div>}
   {rows.length>limit&&<Button onClick={()=>more(limit+20)}>{t("Show more","Mehr anzeigen")}</Button>}
  </>}
 </section>;
}
