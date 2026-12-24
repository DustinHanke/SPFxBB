import * as React from "react";
import { Button, Card, Field, Select, Text, Textarea } from "@fluentui/react-components";
import type { Context } from "./Discover";
import type { Snapshot } from "./activity";
import css from "./Board.module.scss";
export function mentionCandidates(s:Snapshot,forums:number[]){
 const allowed=new Set(forums),topics=s.topics.filter(x=>allowed.has(x.parent)),ids=new Set(topics.map(x=>x.id));
 const people=new Map<number,{id:number;name:string;date:string}>();
 for(const x of topics.concat(s.posts.filter(p=>ids.has(p.parent)))){
  if(x.owner>0&&x.author.trim()&&(!people.has(x.owner)||people.get(x.owner)!.date<x.created))people.set(x.owner,{id:x.owner,name:x.author,date:x.created});
 }
 return Array.from(people.values()).sort((a,b)=>a.name.localeCompare(b.name)||a.id-b.id);
}
function signatureKey(scope:string,user:number){return "spfxbb.signature.v1:"+JSON.stringify([scope,user]);}
export function localSignature(scope:string,user:number,storage?:Storage):string{
 if(!user)return "";
 try{const value=(storage||localStorage).getItem(signatureKey(scope,user))||"";return value.length<=300?value:"";}catch{return "";}
}
export function setSignature(scope:string,user:number,value:string,storage?:Storage):boolean{
 if(!user||value.length>300)return false;
 try{const store=storage||localStorage; if(value.trim())store.setItem(signatureKey(scope,user),value.trim());else store.removeItem(signatureKey(scope,user));return true;}catch{return false;}
}
export function ComposeTools({ctx,append}:{ctx:Context;append:(text:string)=>void}):React.ReactElement{
 const {repo,data,t}=ctx;
 const [open,toggle]=React.useState(false),[signature,set]=React.useState(()=>localSignature(repo.scope,data.user)),[saved,save]=React.useState(""),[people,setPeople]=React.useState<ReturnType<typeof mentionCandidates>>(),[person,choose]=React.useState(0),[failure,fail]=React.useState(false);
 React.useEffect(()=>{
  let active=true;
  if(open&&!people)void repo.snapshot().then(s=>{if(active)setPeople(mentionCandidates(s,data.forums.map(f=>f.id)));}).catch(()=>{if(active)fail(true);});
  return()=>{active=false};
 },[open,repo,data,people]);
 const pick=people?.find(x=>x.id===person);
 return <div>
  <Button type="button" aria-expanded={open} onClick={()=>toggle(!open)}>{t("Signature and mentions","Signatur und Erwähnungen")}</Button>
  {open&&<Card appearance="outline">
   <Field label={t("Device-local signature","Lokale Signatur")} hint={t("Stored only on this browser when saved; inserted only on request.","Nur beim Speichern in diesem Browser gespeichert; Einfügen auf Anfrage.")}>
    <Textarea maxLength={300} value={signature} onChange={(_,choice)=>set(choice.value)}/>
   </Field>
   <div className={css.actions}>
    <Button type="button" onClick={()=>save(setSignature(repo.scope,data.user,signature)?t("Signature saved on this device","Signatur auf diesem Gerät gespeichert"):t("Signature storage unavailable","Signaturspeicher nicht verfügbar"))}>{t("Save local signature","Lokale Signatur speichern")}</Button>
    <Button type="button" disabled={!signature.trim()} onClick={()=>append("\n\n---\n"+signature.trim())}>{t("Insert signature","Signatur einfügen")}</Button>
   </div>
   {saved&&<Text role="status">{saved}</Text>}
   <Field label={t("Mention a recent contributor","Aktuellen Autor erwähnen")} hint={t("ID mention can be found by a manual inbox scan; no external notification or access grant.","ID-Erwähnung ist beim manuellen Eingangsscan auffindbar; keine externe Benachrichtigung oder Zugriffsfreigabe.")}>
    <Select disabled={!people} value={String(person)} onChange={(_,d)=>choose(Number(d.value))}>
     <option value="0">{t("Select contributor","Autor auswählen")}</option>
     {people?.map(p=><option key={p.id} value={p.id}>{p.name} · #{p.id}</option>)}
    </Select>
   </Field>
   <Button type="button" disabled={!pick} onClick={()=>{if(pick)append(" @"+pick.name+" [member:"+pick.id+"] ");}}>{t("Insert text mention","Text-Erwähnung einfügen")}</Button>
   {failure&&<Text>{t("Contributor list unavailable.","Autorenliste nicht verfügbar.")}</Text>}
  </Card>}
 </div>;
}
