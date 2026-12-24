import * as React from "react";
import { Badge, Button, Card, Field, Link, MessageBar, MessageBarBody, Persona, Subtitle2, Text, Textarea, Input, Title2 } from "@fluentui/react-components";
import type { Context } from "./Discover";
import type { Snapshot } from "./activity";
import { personalContributions } from "./MyActivity";
import { DirectoryProfile } from "./DirectoryProfile";
import { PublicProfileRecord, validPublicProfile, rankTitle } from "./PublicProfile";
import { buildReputation, rankScores, ReputationResult } from "./ReputationScore";
import { topicName } from "./CommunityHub";
import { explain } from "./errors";
import css from "./Board.module.scss";
export function ProfilePage({ctx,s,user}:{ctx:Context;s:Snapshot;user:number}):React.ReactElement{
 const {repo,data,t,stamp,ranks}=ctx;
 const own=user===data.user;
 const contributions=personalContributions(s,user,data.forums.map(f=>f.id),"all");
 const [record,set]=React.useState<PublicProfileRecord|null|undefined>();
 const [bio,text]=React.useState(""),[tags,tag]=React.useState(""),[edit,editing]=React.useState(false),[busy,wait]=React.useState(false),[error,fail]=React.useState(""),[note,setNote]=React.useState(""),[tick,refresh]=React.useState(0);
 const [reputation,points]=React.useState<ReputationResult>(),[scoreBusy,scoreWait]=React.useState(false),[scoreError,scoreFail]=React.useState(false);
 const lock=React.useRef(false);
 React.useEffect(()=>{
  let active=true;set(undefined);fail("");
  void repo.publicProfile(user).then(row=>{if(active){set(row);text(row?.profile.bio||"");tag(row?.profile.tags.join(", ")||"");}})
    .catch(e=>{if(active)fail(explain(e,t))});
  return()=>{active=false};
 },[repo,user,tick]);
 const name=own?data.name:contributions[0]?.item.author||record?.name;
 async function save():Promise<void>{
  if(lock.current||!own||!data.write||record===undefined)return;
  lock.current=true;wait(true);fail("");setNote("");
  try{
   const value=validPublicProfile({bio,tags:tags.split(",").map(x=>x.trim()).filter(Boolean)});
   await repo.savePublicProfile(value,record);
   const current=await repo.publicProfile(user);set(current);text(current?.profile.bio||"");tag(current?.profile.tags.join(", ")||"");editing(false);setNote(t("Public profile saved.","Öffentliches Profil gespeichert."));
  }catch(e){fail(explain(e as Error,t));}finally{lock.current=false;wait(false);}
 }
 async function loadScore():Promise<void>{
  scoreWait(true);scoreFail(false);
  try{points(await buildReputation(repo,s,data.forums.map(f=>f.id)));}
  catch{scoreFail(true);}finally{scoreWait(false);}
 }
 const scored=rankScores(reputation?.scores||[]).find(x=>x.user===user);
 return <section>
  <div className={css.actions}><Link href="#bb/people">{t("Contributor directory","Autorenverzeichnis")}</Link><Link href="#bb/reputation">{t("Reputation toplist","Reputations-Topliste")}</Link></div>
  <Title2 as="h2" block>{own?t("My profile","Mein Profil"):t("Contributor profile","Autorenprofil")}</Title2>
  {!name?<p>{t("No readable contributor profile in the current window.","Kein lesbares Autorenprofil im aktuellen Ausschnitt.")}</p>:<>
   <Card appearance="outline">
    <Persona name={name} secondaryText={"#"+user} avatar={{color:"colorful"}}/>
    <DirectoryProfile repo={repo} id={user} name={name} t={t}/>
    <Subtitle2 as="h3">{t("About","Über mich")}</Subtitle2>
    <Text size={200}>{t("Optional self-authored profile visible to the board audience. Microsoft 365 name and directory fields remain read-only.","Optionales selbst verfasstes Profil für das Forenpublikum. Microsoft-365-Name und Verzeichnisfelder bleiben schreibgeschützt.")}</Text>
    {record===undefined&&!error?<Text role="status">{t("Checking public profile…","Öffentliches Profil wird geprüft…")}</Text>:
      !edit&&<>
       <Text>{record?.profile.bio||t("No bio published.","Keine Biografie veröffentlicht.")}</Text>
       <div className={css.actions}>{record?.profile.tags.map(value=><Badge key={value} appearance="tint">{value}</Badge>)}</div>
       {own&&data.write&&record!==undefined&&<Button onClick={()=>editing(true)}>{t("Edit public profile","Öffentliches Profil bearbeiten")}</Button>}
      </>}
    {edit&&<>
     <Field label={t("Public bio (600 characters)","Öffentliche Biografie (600 Zeichen)")}><Textarea value={bio} maxLength={600} rows={4} disabled={busy} onChange={(_,d)=>text(d.value)}/></Field>
     <Field label={t("Interests (up to 5, comma-separated)","Interessen (bis zu 5, kommagetrennt)")}><Input value={tags} disabled={busy} onChange={(_,d)=>tag(d.value)}/></Field>
     <Text size={200}>{t("Do not enter sensitive personal information; everyone with board read access may see this.","Keine sensiblen personenbezogenen Daten eingeben; alle mit Leserechten können dies sehen.")}</Text>
     <div className={css.actions}><Button appearance="primary" disabled={busy} onClick={()=>void save()}>{t("Publish profile","Profil veröffentlichen")}</Button><Button disabled={busy} onClick={()=>{editing(false);text(record?.profile.bio||"");tag(record?.profile.tags.join(", ")||"");}}>{t("Cancel profile edit","Profilbearbeitung abbrechen")}</Button></div>
    </>}
    {error&&<MessageBar intent="warning"><MessageBarBody>{error} <Button disabled={busy} onClick={()=>{editing(false);refresh(n=>n+1)}}>{t("Reload profile","Profil neu laden")}</Button></MessageBarBody></MessageBar>}
    {note&&<Text role="status">{note}</Text>}
   </Card>
   <Card appearance="outline">
    <Subtitle2 as="h3">{t("Community recognition","Community-Anerkennung")}</Subtitle2>
    <Button disabled={scoreBusy} onClick={()=>void loadScore()}>{t("Check current reputation","Aktuelle Reputation prüfen")}</Button>
    {scoreError&&<Text role="status">{t("Reputation unavailable.","Reputation nicht verfügbar.")}</Text>}
    {reputation&&<>
     {scored?<div className={css.actions}><Badge color="brand">#{scored.rank}</Badge><Badge appearance="tint">{scored.points} {t("points","Punkte")}</Badge>{rankTitle(scored.points,ranks)&&<Badge color="success">{rankTitle(scored.points,ranks)}</Badge>}</div>:<Text>{t("No eligible points in this window.","Keine anrechenbaren Punkte in diesem Ausschnitt.")}</Text>}
     <Text size={200}>{reputation.partial?t("Incomplete observed window; not an all-time ranking.","Unvollständiger Ausschnitt; keine Gesamtrangliste."):t("Derived from current recorded votes and accepted answers.","Aus aktuellen Stimmen und akzeptierten Lösungen berechnet.")}</Text>
    </>}
   </Card>
   <Subtitle2 as="h3" block>{t("Recent visible contributions","Letzte sichtbare Beiträge")}</Subtitle2>
   <div className={css.directory}>{contributions.slice(0,20).map(row=><Card appearance="outline" key={(row.reply?"reply:":"topic:")+row.item.id}><Link href={"#bb/"+row.topic.parent+"/"+row.topic.id+(row.reply?"/"+(row.item.id-1):"")}>{topicName(row.topic.title)}</Link><Text size={200}>{row.reply?t("Reply","Antwort"):t("Topic","Thema")} · {stamp(row.item.created)}</Text></Card>)}</div>
   {!contributions.length&&<p>{t("No visible contributions in the recent window.","Keine sichtbaren Beiträge im aktuellen Ausschnitt.")}</p>}
  </>}
 </section>;
}
