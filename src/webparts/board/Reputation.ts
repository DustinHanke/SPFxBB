import type { Snapshot } from "./activity";
import type { SignalPage } from "./model";

export interface ContributionBadge { accepted?: number; guides: number; topics: number; replies: number }
// Use only observed, parent-matched source rows. An unanswered status may be
// unknown when controls are partial; this never assigns authority to a person.
export function contributionBadges(s: Snapshot, controls?: SignalPage): Map<number, ContributionBadge> {
 const result=new Map<number,ContributionBadge>();
 const topics=new Map(s.topics.map(x=>[x.id,x]));
 const posts=new Map(s.posts.filter(x=>topics.has(x.parent)).map(x=>[x.id,x]));
 const get=(id:number):ContributionBadge=>{
  let row=result.get(id);
  if(!row){row={accepted:controls&&!controls.partial?0:undefined,guides:0,topics:0,replies:0};result.set(id,row);}
  return row;
 };
 for(const topic of Array.from(topics.values()))if(topic.owner>0){const r=get(topic.owner);r.topics++;if(topic.title.startsWith("[Guide] "))r.guides++;}
 for(const post of Array.from(posts.values()))if(post.owner>0)get(post.owner).replies++;
 if(controls&&!controls.partial){
  const seen=new Set<number>();
  for(const control of controls.rows.slice().sort((a,b)=>b.id-a.id)){
   if(control.target!=="answer"||seen.has(control.topic))continue;
   seen.add(control.topic);
   if(!/^[1-9]\d*$/.test(control.value))continue;
   const reply=posts.get(Number(control.value)),topic=topics.get(control.topic);
   if(reply&&topic&&reply.parent===topic.id&&reply.owner>0&&reply.owner!==topic.owner){
    const r=get(reply.owner);r.accepted=(r.accepted||0)+1;
   }
  }
 }
 return result;
}
