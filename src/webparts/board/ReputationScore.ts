import { historyLimits,stopIfCancelled,HistoryWindow } from "./HistoryWindow";
import type { Snapshot, Summary } from "./activity";
import type { Repository, Signal, SignalPage } from "./model";
import { article } from "./Knowledge";
import { reviewFingerprint } from "./KnowledgeReview";

/**
 * Current article target -> source recipient. Derived from an explicitly
 * re-read article; older revision targets never appear here.
 */
export interface VerifiedArticle { topic:number; target:string; owner:number; name?:string }
export interface Score { user:number; name:string; helpful:number; reactions:number; accepted:number; points:number }
export interface ReputationResult {
  scores:Score[];
  partial:boolean;
  verifiedArticles:number;
  skippedArticles:number;
  extended?:boolean;
  counts?:{topics:number;replies:number;controls:number;reactions:number};
}
export function recognitionTime(row:Signal):number {return Date.parse(row.modified||row.created||"");}
export function recognizedSince(row:Signal,since?:number):boolean{return since===undefined||Number.isFinite(recognitionTime(row))&&recognitionTime(row)>=since;}
export const weights={helpful:1,reaction:1,accepted:3} as const;
const articleLimit=20;
export function visibleSnapshot(s:Snapshot,forumIds:number[]):Snapshot{
 const allowed=new Set(forumIds),topics=s.topics.filter(x=>allowed.has(x.parent));
 const ids=new Set(topics.map(x=>x.id));
 return {...s,topics,posts:s.posts.filter(x=>ids.has(x.parent))};
}
function positiveId(value:number):boolean{return Number.isSafeInteger(value)&&value>0;}
function newest(rows:Signal[],keyOf:(row:Signal)=>string|undefined):Signal[]{
 const byKey=new Map<string,Signal>();
 for(const row of rows){
  const key=keyOf(row);
  if(key&&positiveId(row.id)&&positiveId(row.user)&&row.id>(byKey.get(key)?.id||0))byKey.set(key,row);
 }
 return Array.from(byKey.values());
}
// Calculate derived points from validated currently visible source targets.
export function scoreReputation(
 s:Snapshot,controls:SignalPage,reactions:SignalPage,articles:VerifiedArticle[],since?:number,
):Score[]{
 const topics=new Map(s.topics.map(x=>[x.id,x]));
 const posts=new Map(s.posts.filter(x=>topics.has(x.parent)).map(x=>[x.id,x]));
 const names=new Map<number,Summary>();
 for(const item of s.topics.concat(Array.from(posts.values()))){
  if(positiveId(item.owner)&&(!names.has(item.owner)||names.get(item.owner)!.created<=item.created))names.set(item.owner,item);
 }
 const earned=new Map<number,Score>();
 function score(owner:number):Score|undefined{
  const name=names.get(owner)?.author||articles.find(a=>a.owner===owner&&a.name)?.name;
  if(!name)return;
  let row=earned.get(owner);
  if(!row){row={user:owner,name,helpful:0,reactions:0,accepted:0,points:0};earned.set(owner,row);}
  return row;
 }
 const answerRows=newest(controls.rows,row=>row.target==="answer"&&topics.has(row.topic)?String(row.topic):undefined);
 for(const mark of answerRows){
  if(!recognizedSince(mark,since))continue;
  const topic=topics.get(mark.topic),reply=posts.get(Number(mark.value));
  if(!topic||!reply||!(/^[1-9]\d*$/.test(mark.value))||reply.parent!==topic.id||reply.owner===topic.owner||reply.owner===mark.user)continue;
  const row=score(reply.owner);if(row)row.accepted++;
 }
 const verified=new Map(articles.map(a=>[a.target,a]));
 function ownerOf(row:Signal):{owner:number;kind:"helpful"|"reaction"}|undefined{
  const match=/^(topics|posts):([1-9]\d*)$/.exec(row.target);
  if(match){
   const item=match[1]==="topics"?topics.get(Number(match[2])):posts.get(Number(match[2]));
   if(!item||row.topic!==(match[1]==="topics"?item.id:item.parent))return;
   return {owner:item.owner,kind:"reaction"};
  }
  const source=verified.get(row.target);
  if(source&&source.topic===row.topic&&topics.has(row.topic)&&positiveId(source.owner))return {owner:source.owner,kind:"helpful"};
 }
 const activeVotes=newest(reactions.rows,row=>ownerOf(row)?row.topic+":"+row.target+":"+row.user:undefined);
 for(const vote of activeVotes){
  if(!recognizedSince(vote,since))continue;
  const recipient=ownerOf(vote);
  if(!recipient||recipient.owner===vote.user)continue;
  const row=score(recipient.owner);if(!row)continue;
  if(recipient.kind==="helpful"&&vote.value==="yes")row.helpful++;
  else if(recipient.kind==="reaction"&&(vote.value==="thanks"||vote.value==="idea"))row.reactions++;
 }
 return Array.from(earned.values()).map(row=>({...row,points:row.helpful*weights.helpful+row.reactions*weights.reaction+row.accepted*weights.accepted})).filter(row=>row.points>0);
}

export async function buildReputation(
 repo:Repository,s:Snapshot,forumIds:number[],maxArticles=articleLimit,since?:number,
):Promise<ReputationResult>{
 const [controls,reactions]=await Promise.all([repo.signals(0,true),repo.signals(0,false)]);
 return reputationFromWindow(repo,{snapshot:s,controls,reactions},forumIds,maxArticles,false,undefined,since);
}
export async function buildExtendedReputation(repo:Repository,forumIds:number[],signal?:AbortSignal,since?:number):Promise<ReputationResult>{
 const history=await repo.historyWindow(signal,true);
 return reputationFromWindow(repo,history,forumIds,historyLimits.articles,true,signal,since);
}
async function reputationFromWindow(repo:Repository,window:HistoryWindow,forumIds:number[],maxArticles:number,extended:boolean,signal?:AbortSignal,since?:number):Promise<ReputationResult>{
 stopIfCancelled(signal);
 const {snapshot:s,controls,reactions}=window;
 const visible=visibleSnapshot(s,forumIds),topics=new Map(visible.topics.map(x=>[x.id,x]));
 // Only current active positive votes need a source re-read. Stale revision
 // targets may be observed here but will be ignored after fingerprint comparison.
 const active=newest(reactions.rows,row=>/^helpful:[1-9]\d*:[a-f0-9]{64}$/.test(row.target)&&
    row.target.split(":")[1]===String(row.topic)&&topics.has(row.topic)?row.target+":"+row.user:undefined)
    .filter(row=>row.value==="yes"&&recognizedSince(row,since)).sort((a,b)=>b.id-a.id);
 const candidates=Array.from(new Set(active.map(row=>row.topic)));
 const cap=Math.min(extended?historyLimits.articles:articleLimit,Math.max(0,Number.isInteger(maxArticles)?maxArticles:articleLimit));
 const verified:VerifiedArticle[]=[];
 let skipped=Math.max(0,candidates.length-cap);
 // Bounded batches avoid issuing all per-article SharePoint requests simultaneously.
 const checks=candidates.slice(0,cap);
 for(let start=0;start<checks.length;start+=4){
  stopIfCancelled(signal);
  const batch=await Promise.all(checks.slice(start,start+4).map(async id=>{
   try{
    const source=await article(repo,topics.get(id)!);
    if(source.controls.partial||source.topic.parent!==topics.get(id)!.parent)return undefined;
    const recipient=source.solution||source.topic;
    const hash=await reviewFingerprint(source);
    return {topic:id,target:"helpful:"+id+":"+hash,owner:recipient.owner,name:recipient.author};
   }catch{return undefined;}
  }));
  stopIfCancelled(signal);
  for(const entry of batch)if(entry)verified.push(entry);else skipped++;
 }
 const missingDates=since!==undefined&&(controls.rows.some(r=>r.target==="answer"&&!Number.isFinite(recognitionTime(r)))||reactions.rows.some(r=>!Number.isFinite(recognitionTime(r))));
 return {scores:scoreReputation(visible,controls,reactions,verified,since),partial:visible.partial||controls.partial||reactions.partial||skipped>0||missingDates,verifiedArticles:verified.length,skippedArticles:skipped,extended,counts:{topics:visible.topics.length,replies:visible.posts.length,controls:controls.rows.length,reactions:reactions.rows.length}};
}
export function rankScores(scores:Score[],mode:"points"|"helpful"="points"){
 const value=(s:Score)=>mode==="helpful"?s.helpful+s.reactions:s.points;
 const sorted=scores.filter(row=>value(row)>0).slice().sort((a,b)=>value(b)-value(a)||a.name.localeCompare(b.name)||a.user-b.user);
 let rank=0,previous=-1;
 return sorted.map((row,i)=>{const count=value(row);if(count!==previous)rank=i+1;previous=count;return {...row,rank};});
}
