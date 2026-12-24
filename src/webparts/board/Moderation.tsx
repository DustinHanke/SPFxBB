import { archivedIds } from "./Archive";
import * as React from "react";
import { Badge, Button, Card, Field, Input, Link, MessageBar, MessageBarBody, Select, Subtitle2, Text } from "@fluentui/react-components";
import type { Context } from "./Discover";
import type { Entry, SignalPage } from "./model";
import { topicName } from "./CommunityHub";
import { explain } from "./errors";
import css from "./Board.module.scss";

export function announcementIds(controls:SignalPage,max=20):number[]{
 const seen=new Set<number>(),selected:number[]=[];
 for(const row of controls.rows.slice().sort((a,b)=>b.id-a.id)){
  if(row.target!=="announce"||seen.has(row.topic)||!Number.isSafeInteger(row.topic)||row.topic<1)continue;
  seen.add(row.topic);
  if(row.value==="1"&&selected.length<max)selected.push(row.topic);
 }
 return selected;
}
export function Announcements({ctx}:{ctx:Context}):React.ReactElement|null{
 const {repo,data,t}=ctx;
 const [rows,set]=React.useState<Entry[]>([]),[partial,limited]=React.useState(false),[error,fail]=React.useState(false);
 React.useEffect(()=>{
  let active=true;
  void (async()=>{
   try{const control=await repo.signals(0,true),archived=archivedIds(control),ids=announcementIds(control).filter(id=>!archived.has(id));
    const topics=await repo.topics(ids), allowed=new Set(data.forums.map(f=>f.id));
    if(active){set(ids.map(id=>topics.find(x=>x.id===id&&allowed.has(x.parent))).filter((x):x is Entry=>!!x));limited(control.partial);}
   }catch{if(active)fail(true);}
  })();
  return()=>{active=false};
 },[repo,data]);
 if(error)return <MessageBar intent="warning"><MessageBarBody>{t("Board announcements unavailable.","Ankündigungen nicht verfügbar.")}</MessageBarBody></MessageBar>;
 if(!rows.length&&!partial)return null;
 return <Card appearance="outline">
  <Subtitle2 as="h3" block>{t("Board announcements","Globale Ankündigungen")}</Subtitle2>
  {partial&&<Text size={200}>{t("Recent control records only; older announcements may be missing.","Nur aktuelle Steuerungseinträge; ältere Ankündigungen können fehlen.")}</Text>}
  {rows.map(row=><div key={row.id}><Badge appearance="tint">{t("Announcement","Ankündigung")}</Badge>{" "}<Link href={"#bb/"+row.parent+"/"+row.id}>{topicName(row.title)}</Link></div>)}
 </Card>;
}
export function MoveTopic({ctx,topic}:{ctx:Context;topic:Entry}):React.ReactElement|null{
 const {repo,data,t}=ctx;
 const [open,toggle]=React.useState(false),[destination,select]=React.useState(0),[busy,wait]=React.useState(false),[error,fail]=React.useState("");
 const lock=React.useRef(false);
 if(!data.admin)return null;
 async function move():Promise<void>{
  if(lock.current||!destination||destination===topic.parent)return;
  lock.current=true;wait(true);fail("");
  try{
   await repo.moveTopic(topic,destination);
   const verified=await repo.topic(topic.id);
   if(verified.parent!==destination)throw Error("412");
   location.hash="#bb/"+destination+"/"+topic.id;
  }catch(e){fail(explain(e as Error,t)+" "+t("Reload and verify the current forum before trying again.","Neu laden und aktuelles Forum vor erneutem Versuch prüfen."));}
  finally{lock.current=false;wait(false);}
 }
 return <div>
  <Button type="button" aria-expanded={open} onClick={()=>toggle(!open)}>{t("Move topic","Thema verschieben")}</Button>
  {open&&<Card appearance="outline">
   <Text>{t("Move the discussion and its existing replies to another forum in this shared-audience site. The topic ID stays the same; old links redirect when the destination remains accessible.","Diskussion mit bestehenden Antworten in ein anderes Forum derselben Website verschieben. ID bleibt gleich; alte Links leiten weiter, wenn das Ziel zugänglich bleibt.")}</Text>
   <Field label={t("Destination forum","Zielforum")}>
    <Select disabled={busy} value={String(destination)} onChange={(_,choice)=>select(Number(choice.value))}>
     <option value="0">{t("Select destination","Ziel auswählen")}</option>
     {data.forums.filter(f=>f.id!==topic.parent).map(f=><option key={f.id} value={f.id}>{f.category} · {f.title}</option>)}
    </Select>
   </Field>
   <div className={css.actions}>
    <Button appearance="primary" disabled={!destination||busy} onClick={()=>void move()}>{t("Confirm move","Verschieben bestätigen")}</Button>
    <Button disabled={busy} onClick={()=>toggle(false)}>{t("Cancel move","Verschieben abbrechen")}</Button>
   </div>
   {error&&<MessageBar intent="error"><MessageBarBody>{error}</MessageBarBody></MessageBar>}
  </Card>}
 </div>;
}

export function RenameTopic({ctx,topic,onSaved}:{ctx:Context;topic:Entry;onSaved:()=>void}):React.ReactElement|null{
 const {repo,data,t}=ctx;
 const [open,toggle]=React.useState(false),[title,name]=React.useState(topicName(topic.title)),[busy,wait]=React.useState(false),[error,fail]=React.useState("");
 const lock=React.useRef(false);
 if(!data.admin&&!(data.edit&&data.user===topic.owner))return null;
 async function save():Promise<void>{
  if(lock.current||!title.trim()||title.trim()===topicName(topic.title))return;
  lock.current=true;wait(true);fail("");
  try{await repo.renameTopic(topic,title);onSaved();}
  catch(e){fail(explain(e as Error,t));}
  finally{lock.current=false;wait(false);}
 }
 return <div>
  <Button type="button" aria-expanded={open} onClick={()=>toggle(!open)}>{t("Rename topic","Thema umbenennen")}</Button>
  {open&&<Card appearance="outline">
   <Field label={t("New topic title","Neuer Thementitel")}><Input value={title} maxLength={180} onChange={(_,choice)=>name(choice.value)} disabled={busy}/></Field>
   <Text size={200}>{t("The topic type, ID, replies and links are retained.","Themenart, ID, Antworten und Links bleiben erhalten.")}</Text>
   <div className={css.actions}>
    <Button appearance="primary" disabled={busy||!title.trim()||title.trim()===topicName(topic.title)} onClick={()=>void save()}>{t("Save topic title","Thementitel speichern")}</Button>
    <Button disabled={busy} onClick={()=>toggle(false)}>{t("Cancel rename","Umbenennen abbrechen")}</Button>
   </div>
   {error&&<MessageBar intent="error"><MessageBarBody>{error}</MessageBarBody></MessageBar>}
  </Card>}
 </div>;
}
