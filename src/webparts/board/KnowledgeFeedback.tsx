import * as React from "react";
import { Text, ToggleButton, MessageBar, MessageBarBody } from "@fluentui/react-components";
import type { Context } from "./Discover";
import type { SignalPage } from "./model";
import { reviewFingerprint, ReviewSource } from "./KnowledgeReview";
import css from "./Board.module.scss";
export function helpfulVotes(page:SignalPage,target:string){
 const rows=new Map<number,typeof page.rows[number]>();
 for(const row of page.rows)if(row.target===target&&row.user>0&&row.id>(rows.get(row.user)?.id||0))rows.set(row.user,row);
 const values=Array.from(rows.values());
 return {rows,yes:values.filter(x=>x.value==="yes").length,no:values.filter(x=>x.value==="no").length};
}
export function KnowledgeFeedback({ctx,source,fresh}:{ctx:Context;source:ReviewSource;fresh:()=>Promise<ReviewSource>}):React.ReactElement{
 const {repo,data,t}=ctx;
 const [target,setTarget]=React.useState(""),[page,setPage]=React.useState<SignalPage>(),[error,fail]=React.useState(false),[busy,wait]=React.useState(false),[tick,refresh]=React.useState(0);
 const lock=React.useRef(false);
 React.useEffect(()=>{
  let active=true;setPage(undefined);fail(false);
  void(async()=>{
   try{const hash=await reviewFingerprint(source), rows=await repo.signals(source.topic.id,false);
    if(active){setPage(rows);setTarget("helpful:"+source.topic.id+":"+hash);}}
   catch{if(active)fail(true);}
  })();
  return()=>{active=false};
 },[repo,source,tick]);
 const tally=page?helpfulVotes(page,target):undefined;
 async function vote(value:string):Promise<void>{
  if(lock.current||!data.write||!page||page.partial||!target)return;
  lock.current=true;wait(true);fail(false);
  try{
   const current=await fresh();
   if("helpful:"+source.topic.id+":"+await reviewFingerprint(current)!==target)throw Error("412");
   const mine=tally?.rows.get(data.user);
   await repo.signal(source.topic.id,target,mine?.value===value?"":value,mine);
   refresh(n=>n+1);
  }catch{fail(true);}finally{lock.current=false;wait(false);}
 }
 return <div>
  <Text>{t("Was this revision useful? Votes are public.","War diese Version hilfreich? Stimmen sind öffentlich.")}</Text>
  {page?.partial?<Text size={200}>{t("Feedback window incomplete; totals and voting hidden.","Feedbackdaten unvollständig; Summen und Abstimmung verborgen.")}</Text>:
   tally&&<div className={css.actions}>
    {(["yes","no"] as const).map(value=><ToggleButton key={value} disabled={busy||!data.write} checked={tally.rows.get(data.user)?.value===value} onClick={()=>void vote(value)}>
      {value==="yes"?t("Helpful","Hilfreich"):t("Not helpful","Nicht hilfreich")} · {tally[value]}
    </ToggleButton>)}
   </div>}
  {error&&<MessageBar intent="warning"><MessageBarBody>{t("Feedback not confirmed; reopen the article and check the current revision.","Feedback nicht bestätigt; Artikel erneut öffnen und aktuelle Version prüfen.")}</MessageBarBody></MessageBar>}
 </div>;
}
