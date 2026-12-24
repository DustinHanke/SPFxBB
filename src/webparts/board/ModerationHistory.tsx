import * as React from "react";
import { Badge, Button, Card, Field, Link, MessageBar, MessageBarBody, Select, Subtitle2, Text } from "@fluentui/react-components";
import type { Context } from "./Discover";
import type { Entry, SignalPage, Signal } from "./model";
import { archivedIds } from "./Archive";
import { topicName } from "./CommunityHub";
import { explain } from "./errors";
import { download } from "./Digest";
import css from "./Board.module.scss";
const auditTargets=["pin","answer","announce","archive","review","related","discussion","publication"];
export function actionLabel(row:Signal,t:Context["t"]):string{
 const off=row.value==="0"||row.value==="";
 switch(row.target){
 case "pin":return off?t("Removed pin","Anheftung entfernt"):t("Pinned topic","Thema angeheftet");
 case "answer":return off?t("Removed solution","Lösung entfernt"):t("Selected solution","Lösung ausgewählt");
 case "announce":return off?t("Removed announcement","Ankündigung entfernt"):t("Announced topic","Thema angekündigt");
 case "archive":return off?t("Restored topic","Thema wiederhergestellt"):t("Archived topic","Thema archiviert");
 case "review":return off?t("Cleared knowledge review","Wissensprüfung entfernt"):t("Recorded knowledge review","Wissensprüfung erfasst");
 case "publication":return t("Updated publication lifecycle","Publikationslebenszyklus aktualisiert");
 case "discussion":return off?t("Reopened discussion status","Diskussionsstatus geöffnet"):row.value==="resolved"?t("Marked discussion resolved","Diskussion als erledigt markiert"):t("Marked duplicate","Duplikat markiert");
 case "related":return off?t("Cleared related links","Verknüpfungen entfernt"):t("Updated related links","Verknüpfungen aktualisiert");
 default:return t("Unknown control","Unbekannte Steuerung");
 }
}
function csv(value:string):string{
 let s=value;if(/^[\s\uFEFF]*[=+\-@]/.test(s)||/^[\t\r\n]/.test(s))s="'"+s;
 return '"'+s.replace(/"/g,'""')+'"';
}
export function eventCsv(rows:Signal[],topics:Entry[],t:Context["t"]):string{
 return [["record_id","topic_id","topic","action","actor_id","actor","created","modified"],
  ...rows.map(row=>[String(row.id),String(row.topic),topics.find(x=>x.id===row.topic)?.title||"",actionLabel(row,t),String(row.user),row.author||"",row.created||"",row.modified||""])]
  .map(r=>r.map(csv).join(",")).join("\r\n");
}
export function ModerationHistory({ctx}:{ctx:Context}):React.ReactElement|null{
 const {repo,data,t,stamp}=ctx;
 const [page,set]=React.useState<SignalPage>(),[topics,setTopics]=React.useState<Entry[]>([]),[kind,choose]=React.useState("all"),[error,fail]=React.useState(""),[tick,refresh]=React.useState(0),[limit,more]=React.useState(20);
 React.useEffect(()=>{
  let active=true;set(undefined);fail("");
  if(!data.admin)return;
  void(async()=>{
   try{const control=await repo.signals(0,true),allowed=new Set(data.forums.map(f=>f.id));
    const ids=Array.from(new Set(control.rows.filter(row=>auditTargets.indexOf(row.target)>=0&&Number.isSafeInteger(row.topic)&&row.topic>0).map(row=>row.topic))).slice(0,100);
    const found:Entry[]=[];
    for(let i=0;i<ids.length;i+=40)found.push(...await repo.topics(ids.slice(i,i+40)));
    if(active){set(control);setTopics(found.filter(x=>allowed.has(x.parent)));}
   }catch(e){if(active)fail(explain(e as Error,t));}
  })();
  return()=>{active=false};
 },[repo,data,tick]);
 if(!data.admin)return null;
 const archived=archivedIds(page),archiveTopics=topics.filter(row=>archived.has(row.id));
 const known=new Set(topics.map(x=>x.id));
 // Do not display details of a source that is not proven readable.
 const events=(page?.rows||[]).filter(row=>known.has(row.topic)&&auditTargets.indexOf(row.target)>=0&&(kind==="all"||row.target===kind));
 return <section aria-label={t("Moderation workspace","Moderationsübersicht")}>
  <Subtitle2 as="h2" block>{t("Moderation workspace","Moderationsübersicht")}</Subtitle2>
  <Button onClick={()=>refresh(n=>n+1)} disabled={!page&&!error}>{t("Refresh moderation","Moderation aktualisieren")}</Button>
  <Text block>{t("Observed owner control records, not an immutable audit log. Archive is organizational; links and search remain available and no item permissions change.","Erfasste Besitzer-Steuerungseinträge, kein manipulationssicheres Auditprotokoll. Archivierung ist organisatorisch; Links und Suche bleiben verfügbar und Rechte ändern sich nicht.")}</Text>
  {error?<MessageBar intent="error"><MessageBarBody>{error}</MessageBarBody></MessageBar>:!page?<p role="status">{t("Loading moderation…","Moderation wird geladen…")}</p>:<>
   {page.partial&&<MessageBar intent="warning"><MessageBarBody>{t("Recent control records only; archive and activity lists may be incomplete.","Nur aktuelle Steuerungseinträge; Archiv und Aktivitäten können unvollständig sein.")}</MessageBarBody></MessageBar>}
   <Subtitle2 as="h3" block>{t("Archived discussions","Archivierte Diskussionen")}</Subtitle2>
   <Text size={200}>{t("Up to 100 readable source topics checked. Open a discussion to restore it.","Bis zu 100 lesbare Quellthemen geprüft. Thema öffnen, um es wiederherzustellen.")}</Text>
   <div className={css.directory}>
    {archiveTopics.map(topic=><Card appearance="outline" key={topic.id}><Badge appearance="tint">{t("Archived","Archiviert")}</Badge><Link href={"#bb/"+topic.parent+"/"+topic.id}>{topicName(topic.title)}</Link></Card>)}
   </div>
   {!archiveTopics.length&&<p>{t("No observed archived discussions.","Keine erfassten archivierten Diskussionen.")}</p>}
   <Subtitle2 as="h3" block>{t("Recent moderation activity","Letzte Moderationsaktivitäten")}</Subtitle2>
   <Field label={t("Control action","Steuerungsaktion")}>
    <Select value={kind} onChange={(_,d)=>{choose(d.value);more(20);}}><option value="all">{t("All actions","Alle Aktionen")}</option>
     {auditTargets.map(action=><option key={action} value={action}>{({pin:t("Pins","Anheftungen"),answer:t("Solutions","Lösungen"),announce:t("Announcements","Ankündigungen"),archive:t("Archive","Archiv"),review:t("Knowledge review","Wissensprüfung"),related:t("Related links","Verknüpfungen"),discussion:t("Discussion status","Diskussionsstatus"),publication:t("Knowledge publication","Wissenspublikation")})[action]}</option>)}
    </Select>
   </Field>
   <Button disabled={!events.length} onClick={()=>download(eventCsv(events,topics,t),"SPFxBB-moderation.csv")}>{t("Export observed activity (CSV)","Erfasste Aktivitäten exportieren (CSV)")}</Button>
   <div className={css.directory}>
    {events.slice(0,limit).map(row=><Card appearance="outline" key={row.id}><Subtitle2>{actionLabel(row,t)}</Subtitle2><Link href={"#bb/"+topics.find(x=>x.id===row.topic)!.parent+"/"+row.topic}>{topicName(topics.find(x=>x.id===row.topic)!.title)}</Link><Text size={200}>{row.author||"#"+row.user} · {row.modified?stamp(row.modified):row.created?stamp(row.created):t("Timestamp unavailable","Zeitpunkt unbekannt")}</Text></Card>)}
   </div>
   {!events.length&&<p>{t("No matching observed actions.","Keine passenden erfassten Aktionen.")}</p>}
   {events.length>limit&&<Button onClick={()=>more(limit+20)}>{t("Show more","Mehr anzeigen")}</Button>}
  </>}
 </section>;
}
