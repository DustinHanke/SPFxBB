import * as React from "react";
import { Badge, Button, Card, Link, MessageBar, MessageBarBody, Subtitle2, Text } from "@fluentui/react-components";
import { ArrowDownloadRegular, BookOpenRegular } from "@fluentui/react-icons";
import type { Context } from "./Discover";
import type { Entry, Repository } from "./model";
import { answers } from "./Knowledge";
import { topicName } from "./CommunityHub";
import { download, topicUrl } from "./Digest";
import css from "./Board.module.scss";

export interface Brief { topic:Entry; replies:Entry[]; accepted?:Entry; partial:boolean; answerUnknown:boolean }
const maxPages=5;
export async function buildBrief(repo:Repository,summary:Entry):Promise<Brief>{
  const [topic,controls]=await Promise.all([repo.topic(summary.id),repo.signals(summary.id,true)]);
  if(topic.id!==summary.id || topic.parent!==summary.parent) throw Error("404");
  const replies:Entry[]=[];
  let cursor:number|undefined;
  const seen=new Set<number>();
  for(let page=0;page<maxPages;page++){
    const result=await repo.page("posts",topic.id,cursor);
    for(const entry of result.entries){
      if(entry.parent!==topic.id || entry.id <= (cursor||0) || seen.has(entry.id)) throw Error("Invalid reply page");
      seen.add(entry.id);replies.push(entry);
    }
    const next=result.next;
    if(next===undefined){cursor=undefined;break;}
    if(!Number.isSafeInteger(next)||next <= (cursor||0) || !seen.has(next)) throw Error("Invalid reply cursor");
    cursor=next;
  }
  const acceptedId=answers(controls).get(topic.id);
  let accepted:Entry|undefined;
  let answerUnknown=controls.partial;
  if(acceptedId&&!controls.partial){
    accepted=replies.find(x=>x.id===acceptedId) || (await repo.posts([acceptedId])).find(x=>x.id===acceptedId&&x.parent===topic.id);
    answerUnknown=!accepted;
  }
  return {topic,replies,accepted,partial:cursor!==undefined,answerUnknown};
}
export function excerpt(body:string,max=500):string{
  // Preserve the actual text; deliberately no generated interpretation.
  return body.length>max?body.slice(0,max)+"…":body;
}
export function briefText(b:Brief,base?:string):string{
  const url=topicUrl(b.topic,base);
  const format=(row:Entry,reply:boolean)=>[
    row.author+" · "+row.created,excerpt(row.body),url+(reply?"/"+(row.id-1):"")
  ].join("\n");
  return [
    topicName(b.topic.title), "Source excerpts (not an AI-generated summary)",
    b.partial?"Incomplete: first 50 replies only.":"Reply window complete at retrieval.",
    b.answerUnknown?"Accepted-answer status unknown.":b.accepted?"Accepted answer included.":"No accepted-answer marker.",
    "Original post\n"+format(b.topic,false),
    ...(b.accepted?["Accepted answer\n"+format(b.accepted,true)]:[]),
    ...b.replies.filter(row=>row.id!==b.accepted?.id).map(row=>"Reply\n"+format(row,true))
  ].join("\n\n");
}
export function ThreadBrief({ctx,topic}:{ctx:Context;topic:Entry}):React.ReactElement{
  const {repo,t,stamp}=ctx;
  const [open,toggle]=React.useState(false),[busy,wait]=React.useState(false),[brief,set]=React.useState<Brief>(),[failure,fail]=React.useState(false);
  const generation=React.useRef(0);
  React.useEffect(()=>()=>{generation.current++},[]);
  async function load():Promise<void>{
    const request=++generation.current;toggle(true);wait(true);set(undefined);fail(false);
    try{const b=await buildBrief(repo,topic);if(request===generation.current)set(b);}
    catch{if(request===generation.current)fail(true);}
    finally{if(request===generation.current)wait(false);}
  }
  const path="#bb/"+topic.parent+"/"+topic.id;
  const render=(row:Entry,reply:boolean,label:string)=><Card appearance="outline" key={label+row.id}>
    <Subtitle2 as="h4">{label}</Subtitle2>
    <Text size={200}>{row.author} · {stamp(row.created)}</Text>
    <Text>{excerpt(row.body)}</Text>
    <Link href={path+(reply?"/"+(row.id-1):"")}>{t("Open source", "Quelle öffnen")} · #{row.id}</Link>
  </Card>;
  return <section aria-label={t("Thread brief","Themenüberblick")}>
    <Button icon={<BookOpenRegular/>} aria-expanded={open} onClick={()=>{if(open){generation.current++;toggle(false);wait(false);}else void load();}}>
      {open?t("Close thread brief","Überblick schließen"):t("Build thread brief","Themenüberblick erstellen")}
    </Button>
    {open&&<div className={css.profile}>
      <Subtitle2 as="h3">{t("Source-linked thread brief","Themenüberblick mit Quellen")}</Subtitle2>
      <Text>{t("Direct excerpts, not an AI-generated summary. No content leaves SharePoint except if you export it.","Direkte Textauszüge statt KI-Zusammenfassung. Inhalte verlassen SharePoint nur beim Export.")}</Text>
      {busy&&<Text role="status">{t("Loading sources…","Quellen werden geladen…")}</Text>}
      {failure&&<MessageBar intent="error"><MessageBarBody>{t("Unable to read the thread. Check access and retry.","Thema nicht lesbar. Zugriff prüfen und erneut versuchen.")}<Button onClick={()=>void load()}>{t("Retry","Erneut versuchen")}</Button></MessageBarBody></MessageBar>}
      {brief&&<>
        {brief.partial&&<Badge color="warning">{t("First 50 replies only","Nur erste 50 Antworten")}</Badge>}
        {brief.answerUnknown&&<MessageBar intent="warning"><MessageBarBody>{t("Accepted-answer status unknown.","Lösungsstatus unbekannt.")}</MessageBarBody></MessageBar>}
        {render(brief.topic,false,t("Original post","Ausgangsbeitrag"))}
        {brief.accepted&&render(brief.accepted,true,t("Accepted answer","Akzeptierte Lösung"))}
        {brief.replies.filter(row=>row.id!==brief.accepted?.id).slice(0,5).map(row=>render(row,true,t("Reply excerpt","Antwortauszug")))}
        <Text size={200}>{t("Preview shows up to five additional replies; export includes all read excerpts.","Vorschau zeigt bis zu fünf weitere Antworten; Export enthält alle gelesenen Auszüge.")}</Text>
        <div className={css.actions}>
          <Button icon={<ArrowDownloadRegular/>} onClick={()=>download(briefText(brief,ctx.shareBase),"SPFxBB-thread-"+topic.id+".md")}>{t("Export Markdown brief","Markdown-Überblick exportieren")}</Button>
          <Button onClick={()=>void load()}>{t("Refresh sources","Quellen aktualisieren")}</Button>
        </div>
      </>}
    </div>}
  </section>;
}
