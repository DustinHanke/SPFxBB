import * as React from "react";
import { Button, Card, Checkbox, Field, MessageBar, MessageBarBody, Subtitle2, Text, Textarea } from "@fluentui/react-components";
import type { Context } from "./Discover";
import type { Entry, SignalPage } from "./model";
import css from "./Board.module.scss";

const header="SPFxBB-Poll: ";
export function parseChoiceText(input:string):string[]|undefined{
 const options=input.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
 if(options.length<2||options.length>6||options.some(x=>x.length>40)||new Set(options.map(x=>x.toLowerCase())).size!==options.length)return;
 return options;
}
export function pollOptions(body:string):string[]|undefined{
 if(!body.startsWith(header))return;
 try{
  const end=body.indexOf("\n"), value=JSON.parse(body.slice(header.length,end<0?undefined:end));
  if(!Array.isArray(value)||!value.every(x=>typeof x==="string"&&!/[\r\n]/.test(x)))return;
  return parseChoiceText(value.join("\n"));
 }catch{return;}
}
export function pollBody(body:string):string{
 if(!pollOptions(body))return body;
 const end=body.indexOf("\n");return end<0?"":body.slice(end+1).replace(/^\n/,"");
}
export function encodePoll(body:string,options?:string[]):string{
 return (options?header+JSON.stringify(options)+"\n\n":"")+pollBody(body);
}
export async function ballotKey(id:number,options:string[],digest:SubtleCrypto=crypto.subtle):Promise<string>{
 const bytes=new TextEncoder().encode(JSON.stringify(options));
 const hash=await digest.digest("SHA-256",bytes);
 return "choice:"+id+":"+Array.from(new Uint8Array(hash),n=>("0"+n.toString(16)).slice(-2)).join("");
}
export function choiceVotes(page:SignalPage,target:string,count:number){
 const rows=new Map<number,typeof page.rows[number]>();
 for(const row of page.rows)if(row.target===target&&row.user>0&&row.id>(rows.get(row.user)?.id||0))rows.set(row.user,row);
 const counts=Array.from({length:count},()=>0);
 let voters=0;
 for(const row of Array.from(rows.values())){
  const values=row.value.split(",").map(Number);
  if(!row.value||values.some(v=>!Number.isInteger(v)||v<1||v>count)||new Set(values).size!==values.length)continue;
  voters++;for(const v of values)counts[v-1]++;
 }
 return {rows,counts,voters};
}
export function ChoiceEditor({value,onChange,t}:{value:string;onChange:(s:string)=>void;t:Context["t"]}):React.ReactElement{
 return <Field label={t("Custom poll choices (optional)","Eigene Umfrageoptionen (optional)")}
  hint={t("One choice per line, 2–6 choices, up to 40 characters each. Leave empty for yes/no/abstain. Editing choices starts a new ballot.","Eine Option pro Zeile, 2–6 Optionen, je höchstens 40 Zeichen. Leer für Ja/Nein/Enthaltung. Geänderte Optionen starten eine neue Abstimmung.")}
  validationState={value.trim()&&!parseChoiceText(value)?"error":"none"}
  validationMessage={value.trim()&&!parseChoiceText(value)?t("Enter 2–6 distinct choices.","2–6 unterschiedliche Optionen eingeben."):undefined}>
  <Textarea value={value} onChange={(_,d)=>onChange(d.value)} rows={3}/>
 </Field>;
}
export function ChoicePoll({ctx,topic,options}:{ctx:Context;topic:Entry;options:string[]}):React.ReactElement{
 const {repo,data,t}=ctx;
 const [target,setTarget]=React.useState(""),[page,setPage]=React.useState<SignalPage>(),[selected,select]=React.useState<number[]>([]);
 const [busy,wait]=React.useState(false),[error,fail]=React.useState(false),[tick,refresh]=React.useState(0);
 const signature=JSON.stringify(options),lock=React.useRef(false);
 React.useEffect(()=>{
  let active=true;setPage(undefined);fail(false);
  void (async()=>{
   try{const key=await ballotKey(topic.id,options),signals=await repo.signals(topic.id,false);
    if(active){setTarget(key);setPage(signals);select((choiceVotes(signals,key,options.length).rows.get(data.user)?.value||"").split(",").map(Number).filter(x=>x>=1&&x<=options.length));}}
   catch{if(active)fail(true);}
  })();
  return()=>{active=false};
 },[repo,topic.id,data.user,signature,tick]);
 const result=page?choiceVotes(page,target,options.length):undefined;
 async function save(clear=false):Promise<void>{
  if(lock.current||!data.write||!page||page.partial||!target)return;
  lock.current=true;wait(true);fail(false);
  try{
   const fresh=await repo.topic(topic.id);
   if(JSON.stringify(pollOptions(fresh.body))!==signature)throw Error("412");
   await repo.signal(topic.id,target,clear?"":selected.slice().sort((a,b)=>a-b).join(","),result?.rows.get(data.user));
   refresh(n=>n+1);
  }catch{fail(true);}finally{lock.current=false;wait(false);}
 }
 return <Card appearance="outline">
  <Subtitle2>{t("Multiple-choice poll","Mehrfachauswahl-Umfrage")}</Subtitle2>
  <Text size={200}>{t("Public votes. Choose one or more options; changing choices starts a new ballot.","Öffentliche Stimmen. Eine oder mehrere Optionen wählen; Änderungen starten eine neue Abstimmung.")}</Text>
  {page?.partial?<MessageBar intent="warning"><MessageBarBody>{t("Vote data incomplete; voting and totals are hidden.","Abstimmungsdaten unvollständig; Stimmen und Summen verborgen.")}</MessageBarBody></MessageBar>:
   result&&<>
    {options.map((option,i)=><Checkbox key={i} label={option+" · "+result.counts[i]} disabled={!data.write||busy}
      checked={selected.indexOf(i+1)>=0} onChange={(_,d)=>select(old=>d.checked?[...old,i+1]:old.filter(x=>x!==i+1))}/>)}
    <Text size={200}>{result.voters} {t("voters","Abstimmende")}</Text>
    {data.write&&<div className={css.actions}>
      <Button appearance="primary" disabled={busy||!selected.length} onClick={()=>void save()}>{t("Submit choices","Auswahl absenden")}</Button>
      <Button disabled={busy||!result.rows.get(data.user)?.value} onClick={()=>void save(true)}>{t("Withdraw vote","Stimme zurücknehmen")}</Button>
    </div>}
   </>}
  {error&&<MessageBar intent="error"><MessageBarBody>{t("Unable to confirm vote. Refresh the topic and check the current ballot.","Stimme nicht bestätigt. Thema neu laden und aktuelle Abstimmung prüfen.")}</MessageBarBody></MessageBar>}
 </Card>;
}
