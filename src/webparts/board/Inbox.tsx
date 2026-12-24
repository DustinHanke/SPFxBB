import * as React from "react";
import { Badge, Button, Card, Field, Link, MessageBar, MessageBarBody, Select, Subtitle2, Title2 } from "@fluentui/react-components";
import type { Context } from "./Discover";
import { collection } from "./Discover";
import type { Snapshot, Summary } from "./activity";
import type { Entry } from "./model";
import css from "./Board.module.scss";
export type Notice = { key:string; topic:Summary; row:Summary; reply:boolean; reasons:("follow"|"own"|"mention")[] };
export function hasMention(body:string,user:number):boolean {
 return Number.isSafeInteger(user)&&user>0&&body.split(/\r?\n/).some(line=>!/^\s*>/.test(line)&&line.indexOf("[member:"+user+"]")>=0);
}
export function notices(s:Snapshot,forums:number[],user:number,following:number[],mentions:{row:Entry;reply:boolean}[]=[]):Notice[]{
 const topics=new Map(s.topics.filter(x=>forums.indexOf(x.parent)>=0).map(x=>[x.id,x] as const));
 const rows=new Map<string,Notice>();
 function add(topic:Summary,row:Summary,reply:boolean,reason:Notice["reasons"][number]):void {
  if(row.owner===user)return;
  const key=(reply?"reply:":"topic:")+row.id,old=rows.get(key);
  if(old){if(old.reasons.indexOf(reason)<0)old.reasons.push(reason);}else rows.set(key,{key,topic,row,reply,reasons:[reason]});
 }
 s.posts.forEach(row=>{const topic=topics.get(row.parent);if(!topic)return;if(following.indexOf(topic.id)>=0)add(topic,row,true,"follow");if(topic.owner===user)add(topic,row,true,"own");});
 // The caller supplies only readable rows loaded from the explicit bounded scan.
 mentions.forEach(({row,reply:isReply})=>{const topic=!isReply?topics.get(row.id):undefined;const reply=isReply?s.posts.find(x=>x.id===row.id&&x.parent===row.parent):undefined;if(!hasMention(row.body,user))return;if(reply&&topics.has(reply.parent))add(topics.get(reply.parent)!,reply,true,"mention");else if(topic&&topic.parent===row.parent)add(topic,topic,false,"mention");});
 return Array.from(rows.values()).sort((a,b)=>b.row.created.localeCompare(a.row.created)||b.row.id-a.row.id||a.key.localeCompare(b.key));
}
const stateKey=(ctx:Context)=>JSON.stringify(["spfxbb.inbox.v1",ctx.repo.scope,ctx.data.user]);
function dismissed(ctx:Context):string[]{try{const x=JSON.parse(localStorage.getItem(stateKey(ctx))||"[]");return Array.isArray(x)?x.filter(y=>typeof y==="string"&&/^(topic|reply):[1-9]\d*$/.test(y)).slice(0,400):[];}catch{return [];}}
export function Inbox({ctx,s}:{ctx:Context;s:Snapshot}):React.ReactElement{
 const {repo,data,t}=ctx;
 const [seen,setSeen]=React.useState(()=>dismissed(ctx)),[filter,setFilter]=React.useState("unread"),[scan,setScan]=React.useState<{row:Entry;reply:boolean}[]>([]),[busy,wait]=React.useState(false),[note,setNote]=React.useState(""),[failed,fail]=React.useState(false);
 const live=React.useRef(true);React.useEffect(()=>()=>{live.current=false;},[]);
 const visible=s.topics.filter(x=>data.forums.some(f=>f.id===x.parent)),ids=new Set(visible.map(x=>x.id));
 const rows=notices(s,data.forums.map(f=>f.id),data.user,collection(ctx,"watch"),scan);
 const items=rows.filter(x=>filter==="all"||filter==="unread"&&seen.indexOf(x.key)<0||filter==="mention"&&x.reasons.indexOf("mention")>=0);
 function mark(keys:string[]):void{const next=Array.from(new Set(keys.concat(seen))).slice(0,400);try{localStorage.setItem(stateKey(ctx),JSON.stringify(next));setSeen(next);fail(false);}catch{fail(true);}}
 async function check():Promise<void>{wait(true);setNote("");setScan([]);try{
  const latest=(a:Summary,b:Summary)=>b.created.localeCompare(a.created)||b.id-a.id;
  const topics=visible.slice().sort(latest).slice(0,40),replies=s.posts.filter(x=>ids.has(x.parent)).sort(latest).slice(0,40);
  const [a,b]=await Promise.all([repo.topics(topics.map(x=>x.id)),repo.posts(replies.map(x=>x.id))]);
  // Topic and reply IDs have separate namespaces. Tag the returned rows with the matching summary;
  // the actual parent and author are checked before any candidate is shown.
  const verified=a.filter(x=>topics.some(y=>y.id===x.id&&y.parent===x.parent&&y.owner===x.owner)).map(row=>({row,reply:false})).concat(b.filter(x=>replies.some(y=>y.id===x.id&&y.parent===x.parent&&y.owner===x.owner)).map(row=>({row,reply:true})));
  if(live.current){setScan(verified);setNote(t("Mention scan checked up to 40 recent topics and 40 replies. Missing or older entries may not appear.","Erwähnungsscan prüft bis zu 40 aktuelle Themen und 40 Antworten. Fehlende oder ältere Einträge können fehlen."));}
 }catch{if(live.current)setNote(t("Mention scan failed; no mention results are shown.","Erwähnungsscan fehlgeschlagen; keine Erwähnungen angezeigt."));}finally{if(live.current)wait(false);}}
 return <section><Title2 as="h2" block>{t("Notification inbox","Benachrichtigungseingang")}</Title2>
 <p>{t("Recent replies to your topics or followed discussions. Read status stays on this device. No emails, background delivery or access grants.","Aktuelle Antworten auf eigene oder abonnierte Themen. Lesestatus bleibt lokal. Keine E-Mails, Hintergrundzustellung oder Zugriffsfreigaben.")}</p>
 <div className={css.filters}><Field label={t("Inbox filter","Eingangsfilter")}><Select value={filter} onChange={(_,d)=>setFilter(d.value)}><option value="unread">{t("Unread","Ungelesen")}</option><option value="all">{t("All activity","Alle Aktivitäten")}</option><option value="mention">{t("Mentions","Erwähnungen")}</option></Select></Field>
 <Button disabled={busy} onClick={()=>void check()}>{t("Scan recent ID mentions","Aktuelle ID-Erwähnungen prüfen")}</Button><Button disabled={!items.length} onClick={()=>mark(items.map(x=>x.key))}>{t("Mark visible as read","Sichtbare als gelesen markieren")}</Button></div>
 {note&&<p role="status">{note}</p>}{s.partial&&<MessageBar intent="warning"><MessageBarBody>{t("Recent window is incomplete.","Aktueller Ausschnitt ist unvollständig.")}</MessageBarBody></MessageBar>}{failed&&<p role="alert">{t("Read status could not be saved.","Lesestatus konnte nicht gespeichert werden.")}</p>}
 <Subtitle2>{items.length} {t("notifications","Benachrichtigungen")}</Subtitle2>{items.map(x=><Card key={x.key} appearance="outline"><Link href={"#bb/"+x.topic.parent+"/"+x.topic.id+(x.reply?"/"+(x.row.id-1):"")}>{x.topic.title}</Link><span>{x.row.author} · {ctx.stamp(x.row.created)}</span><div className={css.actions}>{x.reasons.map(r=><Badge key={r} appearance="tint">{r==="own"?t("Your topic","Dein Thema"):r==="follow"?t("Followed topic","Abonniertes Thema"):t("Mention","Erwähnung")}</Badge>)}{seen.indexOf(x.key)<0&&<Button size="small" onClick={()=>mark([x.key])}>{t("Mark read","Als gelesen markieren")}</Button>}</div></Card>)}
 {!items.length&&<p>{t("No matching recent notifications.","Keine passenden aktuellen Benachrichtigungen.")}</p>}</section>;
}
