export interface PersonalState{saved:number[];watch:number[];seen:Array<{topic:number;reply:number}>}
export interface PersonalRecord{id:number;owner:number;version:string;state:PersonalState}
export interface PersonalMetadata{BaseTemplate:number;ReadSecurity:number;WriteSecurity:number;EnableVersioning:boolean;EffectiveBasePermissions:{Low:string|number}}
export interface PersonalField{InternalName:string;TypeAsString:string;Indexed?:boolean;EnforceUniqueValues?:boolean}
export function acceptsPersonalStore(meta:PersonalMetadata,fields:PersonalField[]):boolean{
 const title=fields.find(x=>x.InternalName==="Title"),body=fields.find(x=>x.InternalName==="BBText"),low=Number(meta.EffectiveBasePermissions?.Low);
 return meta.BaseTemplate===100&&meta.ReadSecurity===2&&meta.WriteSecurity===2&&meta.EnableVersioning===true&&
  Number.isInteger(low)&&!!(low&1)&&title?.TypeAsString==="Text"&&title.Indexed===true&&title.EnforceUniqueValues===true&&body?.TypeAsString==="Note";
}
export function validatePersonalState(value:unknown):PersonalState{
 const state=value as PersonalState;
 const validId=(x:unknown):x is number=>typeof x==="number"&&Number.isSafeInteger(x)&&x>0;
 const validIds=(ids:unknown):ids is number[]=>Array.isArray(ids)&&ids.length<=40&&ids.every(validId)&&new Set(ids).size===ids.length;
 if(!state||!validIds(state.saved)||!validIds(state.watch)||!Array.isArray(state.seen)||state.seen.length>100||
   !state.seen.every(row=>row&&validId(row.topic)&&Number.isSafeInteger(row.reply)&&row.reply>=0)||
   new Set(state.seen.map(row=>row.topic)).size!==state.seen.length)throw Error("personal.invalid");
 return {saved:state.saved.slice(),watch:state.watch.slice(),seen:state.seen.map(row=>({topic:row.topic,reply:row.reply}))};
}
export function parsePersonalState(text:string):PersonalState{
 try{return validatePersonalState(JSON.parse(text));}catch{throw Error("personal.invalid");}
}
function collectionKey(scope:string,user:number,kind:string):string{return ["spfxbb",scope,user,kind].join(":");}
function markerPrefix(scope:string,user:number):string{return ["spfxbb.seen",scope,user,""].join(":");}
export function localPersonalState(scope:string,user:number,storage?:Storage):PersonalState{
 if(!user||!scope)throw Error("personal.invalid");
 const store=storage||localStorage;
 const read=(kind:string)=>{
  const raw=JSON.parse(store.getItem(collectionKey(scope,user,kind))||"[]");
  if(!Array.isArray(raw))throw Error("personal.invalid");
  return Array.from(new Set(raw.filter(x=>Number.isSafeInteger(x)&&x>0))).slice(0,40) as number[];
 };
 const prefix=markerPrefix(scope,user),seen:Array<{topic:number;reply:number}>=[];
 for(let i=0;i<store.length;i++){
  const key=store.key(i);if(!key?.startsWith(prefix))continue;
  const topic=Number(key.slice(prefix.length)),reply=Number(store.getItem(key));
  if(Number.isSafeInteger(topic)&&topic>0&&Number.isSafeInteger(reply)&&reply>=0)seen.push({topic,reply});
 }
 seen.sort((a,b)=>b.reply-a.reply||b.topic-a.topic);
 return validatePersonalState({saved:read("saved"),watch:read("watch"),seen:seen.slice(0,100)});
}
export function replaceLocalPersonalState(scope:string,user:number,value:PersonalState,storage?:Storage):void{
 if(!scope||!user)throw Error("personal.invalid");
 const state=validatePersonalState(value),store=storage||localStorage,prefix=markerPrefix(scope,user);
 const keys:string[]=[];
 for(let i=0;i<store.length;i++){const key=store.key(i);if(key?.startsWith(prefix))keys.push(key);}
 store.setItem(collectionKey(scope,user,"saved"),JSON.stringify(state.saved));
 store.setItem(collectionKey(scope,user,"watch"),JSON.stringify(state.watch));
 keys.forEach(key=>store.removeItem(key));
 state.seen.forEach(row=>store.setItem(prefix+row.topic,String(row.reply)));
}
