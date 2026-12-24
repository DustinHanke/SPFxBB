import * as React from "react";
import { Button, Card, Field, Link, MessageBar, MessageBarBody, Select, Subtitle2, Text } from "@fluentui/react-components";
import type { Context } from "./Discover";
import type { Entry, SignalPage } from "./model";
import type { Summary } from "./activity";
import { topicName } from "./CommunityHub";
import css from "./Board.module.scss";
export function relatedIds(controls:SignalPage|undefined,id:number):number[]|undefined{
 if(!controls||controls.partial)return;
 const row=controls.rows.filter(x=>x.target==="related"&&x.topic===id).sort((a,b)=>b.id-a.id)[0];
 if(!row||row.value==="0")return [];
 if(!/^[1-9]\d*(?:,[1-9]\d*){0,4}$/.test(row.value))return;
 const ids=row.value.split(",").map(Number);
 if(ids.some(x=>!Number.isSafeInteger(x)||x===id)||new Set(ids).size!==ids.length)return;
 return ids;
}
export function RelatedArticles({ctx,topic,controls,candidates,reload}:{ctx:Context;topic:Entry;controls:SignalPage; candidates:Summary[];reload:()=>void}):React.ReactElement{
 const {repo,data,t}=ctx;
 const ids=relatedIds(controls,topic.id),key=ids?.join(",")||"";
 const [rows,set]=React.useState<Entry[]>([]),[choice,select]=React.useState(0),[busy,wait]=React.useState(false),[error,fail]=React.useState(false);
 const lock=React.useRef(false);
 const accessible=new Set(data.forums.map(f=>f.id));
 React.useEffect(()=>{
  let active=true;set([]);
  if(ids)void repo.topics(ids).then(found=>{if(active)set(ids.map(id=>found.find(x=>x.id===id&&accessible.has(x.parent))).filter((x):x is Entry=>!!x));}).catch(()=>{if(active)fail(true);});
  return()=>{active=false};
 },[repo,key,topic.id]);
 async function save(next:number[]):Promise<void>{
  if(lock.current||!data.admin||!ids||next.length>5)return;
  lock.current=true;wait(true);fail(false);
  try{
   const fresh=await repo.signals(topic.id,true);
   const remote=relatedIds(fresh,topic.id);
   if(!remote||remote.join(",")!==key)throw Error("412");
   if(next.some(x=>x===topic.id))throw Error("400");
   const found=await repo.topics(next);
   if(next.some(id=>!found.some(x=>x.id===id&&accessible.has(x.parent))))throw Error("404");
   // Append a new owner-control version, never alter linked topics or permissions.
   await repo.signal(topic.id,"related",next.length?next.join(","):"0");
   reload();
  }catch{fail(true);}finally{lock.current=false;wait(false);}
 }
 return <Card appearance="outline">
  <Subtitle2 as="h4">{t("Curated related discussions","Kuratierte verwandte Diskussionen")}</Subtitle2>
  {!ids?<Text>{t("Related-link status unknown.","Status der Verknüpfungen unbekannt.")}</Text>:
   <>
    {rows.map(row=><div key={row.id} className={css.actions}>
      <Link href={"#bb/"+row.parent+"/"+row.id}>{topicName(row.title)}</Link>
      {data.admin&&<Button disabled={busy} onClick={()=>void save(ids.filter(id=>id!==row.id))}>{t("Remove link","Verknüpfung entfernen")}</Button>}
    </div>)}
    {rows.length<ids.length&&<Text>{t("Some linked sources are no longer available.","Einige verknüpfte Quellen sind nicht mehr verfügbar.")}</Text>}
    {!ids.length&&<Text>{t("No curated links yet.","Noch keine kuratierten Verknüpfungen.")}</Text>}
    {data.admin&&<div>
      <Field label={t("Link a recent discussion","Aktuelle Diskussion verknüpfen")}>
        <Select disabled={busy||ids.length>=5} value={String(choice)} onChange={(_,d)=>select(Number(d.value))}>
          <option value="0">{t("Select discussion","Diskussion auswählen")}</option>
          {candidates.filter(x=>x.id!==topic.id&&accessible.has(x.parent)&&ids.indexOf(x.id)<0).map(x=><option key={x.id} value={x.id}>{topicName(x.title)}</option>)}
        </Select>
      </Field>
      <Button disabled={busy||!choice||ids.length>=5} onClick={()=>void save(ids.concat(choice))}>{t("Add related link","Verknüpfung hinzufügen")}</Button>
      {!!ids.length&&<Button disabled={busy} onClick={()=>void save([])}>{t("Clear related links","Verknüpfungen löschen")}</Button>}
    </div>}
   </>}
  {error&&<MessageBar intent="warning"><MessageBarBody>{t("Related links not confirmed. Reopen this article and verify.","Verknüpfungen nicht bestätigt. Artikel erneut öffnen und prüfen.")}</MessageBarBody></MessageBar>}
 </Card>;
}
