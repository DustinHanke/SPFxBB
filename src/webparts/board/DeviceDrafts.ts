export interface DraftValue{body:string;title:string;requestId?:string}
const ttl=7*86400000;
export function draftStorageKey(scope:string,user:number,forum:number,topic:number):string|undefined{
 if(!scope||!Number.isSafeInteger(user)||user<1||!Number.isSafeInteger(forum)||forum<1||!Number.isSafeInteger(topic)||topic<0)return;
 return "spfxbb.draft.v1:"+JSON.stringify([scope,user,forum,topic]);
}
function valid(value:unknown):value is DraftValue{
 const v=value as DraftValue;
 return !!v&&typeof v.body==="string"&&v.body.length<=20000&&typeof v.title==="string"&&v.title.length<=180&&
   (v.requestId===undefined||typeof v.requestId==="string"&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(v.requestId));
}
export function readDeviceDraft(key:string,storage?:Storage,now=Date.now()):DraftValue|undefined{
 try{
  const store=storage||localStorage;
  const raw=store.getItem(key);if(!raw)return;
  const row=JSON.parse(raw);
  if(!Number.isFinite(row.expires)||row.expires<=now||row.expires>now+ttl||!valid(row.value)){
   store.removeItem(key);return;
  }
  return row.value;
 }catch{return;}
}
export function writeDeviceDraft(key:string,value:DraftValue,storage?:Storage,now=Date.now()):boolean{
 try{
  const store=storage||localStorage;
  if(!valid(value))return false;
  if(!value.body&&!value.title){store.removeItem(key);return true;}
  store.setItem(key,JSON.stringify({expires:now+ttl,value}));return true;
 }catch{return false;}
}
export function clearDeviceDraft(key:string,storage?:Storage):boolean{
 try{(storage||localStorage).removeItem(key);return true;}catch{return false;}
}
