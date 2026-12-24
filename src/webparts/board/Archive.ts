import type { SignalPage } from "./model";
// Newest owner control wins. Do not infer security or deletion from a marker.
export function archivedIds(page:SignalPage|undefined):Set<number>{
 const seen=new Set<number>(),active=new Set<number>();
 if(!page)return active;
 for(const row of page.rows.slice().sort((a,b)=>b.id-a.id)){
  if(row.target!=="archive"||!Number.isSafeInteger(row.topic)||row.topic<1||seen.has(row.topic))continue;
  seen.add(row.topic);
  if(row.value==="1")active.add(row.topic);
 }
 return active;
}
