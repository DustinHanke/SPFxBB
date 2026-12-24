import type { Snapshot } from "./activity";
import type { SignalPage } from "./model";

export const historyLimits={topics:2000,replies:2000,controls:5000,reactions:5000,articles:50} as const;
export interface HistoryWindow { snapshot:Snapshot; controls:SignalPage; reactions:SignalPage }
export interface HistoricalPage<T>{rows:T[];more:boolean}
export function stopIfCancelled(signal?:AbortSignal):void{
 if(signal?.aborted)throw Error("history.cancelled");
}
/**
 * Read descending stable list IDs. A server continuation is treated as
 * incomplete unless we reach an exhausted page; never follow arbitrary URLs.
 */
export async function boundedHistory<T extends {id:number}>(
 read:(before:number|undefined,take:number)=>Promise<HistoricalPage<T>>,
 maximum:number,pageSize:number,signal?:AbortSignal,
):Promise<{rows:T[];partial:boolean}>{
 if(!Number.isSafeInteger(maximum)||maximum<1||!Number.isSafeInteger(pageSize)||pageSize<1)throw Error("history.invalid");
 const rows:T[]=[];let before:number|undefined,pages=0;
 // A server returning very short pages must not turn a bounded scan into thousands of requests.
 const maxPages=Math.ceil(maximum/pageSize)+10;
 while(rows.length<maximum&&pages<maxPages){
  pages++;
  stopIfCancelled(signal);
  const take=Math.min(pageSize,maximum-rows.length);
  const page=await read(before,take);stopIfCancelled(signal);
  if(!Array.isArray(page.rows)||page.rows.length>take+1)throw Error("history.invalid");
  let previous=before??Number.MAX_SAFE_INTEGER;
  for(const row of page.rows){
   if(!Number.isSafeInteger(row.id)||row.id<1||row.id>=previous)throw Error("history.invalid");
   previous=row.id;
  }
  const visible=page.rows.slice(0,take);
  rows.push(...visible);
  const more=page.more||page.rows.length>take;
  if(!more)return {rows,partial:false};
  if(!visible.length)throw Error("history.invalid");
  before=visible[visible.length-1].id;
  if(rows.length===maximum)return {rows,partial:true};
 }
 return {rows,partial:true};
}
