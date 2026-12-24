import * as React from "react";
import { Badge, Button, Card, Field, Link, MessageBar, MessageBarBody, Select, Text, Title2 } from "@fluentui/react-components";
import type { Snapshot, Summary } from "./activity";
import type { Context } from "./Discover";
import type { SignalPage } from "./model";
import { answers } from "./Knowledge";
import { topicName, prefix, types } from "./CommunityHub";
import css from "./Board.module.scss";
export type ActivityKind="all"|"topics"|"replies"|"questions";
export interface PersonalContribution { item:Summary; topic:Summary; reply:boolean }
export function personalContributions(s:Snapshot,user:number,forums:number[],kind:ActivityKind):PersonalContribution[]{
 const visible=new Set(forums);
 const topics=new Map(s.topics.filter(x=>visible.has(x.parent)).map(x=>[x.id,x]));
 const ownTopics=Array.from(topics.values()).filter(x=>x.owner===user && user>0);
 const rows:PersonalContribution[]=[];
 if(kind!=="replies") for(const item of ownTopics) if(kind!=="questions"||prefix(item.title)===types[1]) rows.push({topic:item,item,reply:false});
 if(kind==="all"||kind==="replies") for(const item of s.posts){
  const topic=topics.get(item.parent);
  if(topic&&item.owner===user&&user>0) rows.push({topic,item,reply:true});
 }
 return rows.sort((a,b)=>b.item.created.localeCompare(a.item.created)||Number(b.reply)-Number(a.reply)||b.item.id-a.item.id);
}
export function MyActivity({ctx,s}:{ctx:Context;s:Snapshot}):React.ReactElement{
 const {repo,data,t,stamp}=ctx;
 const [kind,choose]=React.useState<ActivityKind>("all"),[limit,more]=React.useState(15),[controls,set]=React.useState<SignalPage>();
 React.useEffect(()=>{
  let active=true;void repo.signals(0,true).then(x=>{if(active)set(x)}).catch(()=>{if(active)set(undefined)});
  return()=>{active=false};
 },[repo,s]);
 const rows=personalContributions(s,data.user,data.forums.map(f=>f.id),kind);
 const solved=controls&&!controls.partial ? answers(controls):undefined;
 return <section>
  <Title2 as="h2" block>{t("My activity","Meine Aktivitäten")}</Title2>
  <Text>{t("Recent contributions from your current SharePoint identity, on any device. Saved topics and read markers are still device-local.","Aktuelle Beiträge deiner SharePoint-Identität, geräteübergreifend. Favoriten und Lesestatus bleiben lokal.")}</Text>
  {s.partial&&<MessageBar intent="warning"><MessageBarBody>{t("Older contributions outside the recent window may be missing.","Ältere Beiträge außerhalb des aktuellen Ausschnitts können fehlen.")}</MessageBarBody></MessageBar>}
  <Field label={t("Contribution type","Beitragsart")}>
   <Select value={kind} onChange={(_,choice)=>{choose(choice.value as ActivityKind);more(15);}}>
    <option value="all">{t("All contributions","Alle Beiträge")}</option>
    <option value="topics">{t("My topics","Meine Themen")}</option>
    <option value="replies">{t("My replies","Meine Antworten")}</option>
    <option value="questions">{t("My questions","Meine Fragen")}</option>
   </Select>
  </Field>
  <div className={css.directory}>
   {rows.slice(0,limit).map(row=><Card appearance="outline" key={(row.reply?"reply:":"topic:")+row.item.id}>
    <Link href={"#bb/"+row.topic.parent+"/"+row.topic.id+(row.reply?"/"+(row.item.id-1):"")}>{topicName(row.topic.title)}</Link>
    <Text size={200}>{row.reply?t("Reply","Antwort"):t("Topic","Thema")} · {stamp(row.item.created)}</Text>
    {!row.reply&&prefix(row.topic.title)===types[1]&&<Badge appearance="tint" color={solved?.has(row.topic.id)?"success":"informative"}>
      {solved ? solved.has(row.topic.id)?t("Answer selected","Lösung ausgewählt"):t("No answer selected","Keine Lösung ausgewählt"):t("Answer status unknown","Lösungsstatus unbekannt")}
    </Badge>}
   </Card>)}
  </div>
  {!rows.length&&<p>{t("No matching contributions in this window.","Keine passenden Beiträge in diesem Ausschnitt.")}</p>}
  {rows.length>limit&&<Button onClick={()=>more(limit+15)}>{t("Show more","Mehr anzeigen")}</Button>}
 </section>;
}
