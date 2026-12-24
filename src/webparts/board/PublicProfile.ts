import type { PersonalField, PersonalMetadata } from "./PersonalState";
export interface PublicProfileData{bio:string;tags:string[]}
export interface PublicProfileRecord{ id:number;owner:number;name:string;version:string;profile:PublicProfileData }
export function validPublicProfile(value:unknown):PublicProfileData{
 const input=value as PublicProfileData;
 if(!input||typeof input.bio!=="string"||input.bio.length>600||
  !Array.isArray(input.tags)||input.tags.length>5||!input.tags.every(x=>typeof x==="string"&&x.trim()&&x.length<=40&&!/[\r\n]/.test(x))||
  new Set(input.tags.map(x=>x.trim().toLowerCase())).size!==input.tags.length)throw Error("profile.invalid");
 return {bio:input.bio.trim(),tags:input.tags.map(x=>x.trim())};
}
export function parsePublicProfile(value:string):PublicProfileData{
 try{return validPublicProfile(JSON.parse(value));}catch{throw Error("profile.invalid");}
}
export function acceptsPublicProfileStore(meta:PersonalMetadata,fields:PersonalField[]):boolean{
 const title=fields.find(x=>x.InternalName==="Title"),body=fields.find(x=>x.InternalName==="BBText"),low=Number(meta.EffectiveBasePermissions?.Low);
 return meta.BaseTemplate===100&&meta.ReadSecurity===1&&meta.WriteSecurity===2&&meta.EnableVersioning===true&&
  Number.isInteger(low)&&!!(low&1)&&title?.TypeAsString==="Text"&&title.Indexed===true&&title.EnforceUniqueValues===true&&body?.TypeAsString==="Note";
}
export interface RankDefinition{minimum:number;label:string}
export const defaultRanks:RankDefinition[]=[
 {minimum:1,label:"Community supporter"},
 {minimum:5,label:"Helpful contributor"},
 {minimum:15,label:"Community contributor"},
 {minimum:40,label:"Community champion"},
];
export function parseRanks(raw:string):RankDefinition[]|undefined{
 if(!raw.trim())return defaultRanks.slice();
 try{
  const input=JSON.parse(raw);
  if(!Array.isArray(input)||!input.length||input.length>8||!input.every(x=>x&&Number.isSafeInteger(x.minimum)&&x.minimum>0&&x.minimum<=100000&&typeof x.label==="string"&&x.label.trim()&&x.label.length<=40)||
     new Set(input.map(x=>x.minimum)).size!==input.length)return;
  return input.map(x=>({minimum:x.minimum,label:x.label.trim()})).sort((a,b)=>a.minimum-b.minimum);
 }catch{return;}
}
export function rankTitle(points:number,ranks:RankDefinition[]=defaultRanks):string|undefined{
 const matches=ranks.filter(row=>row.minimum<=points);
 return matches.length?matches[matches.length-1].label:undefined;
}
