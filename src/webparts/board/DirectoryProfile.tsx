import * as React from "react";
import { Avatar, Button, Text } from "@fluentui/react-components";
import type { Repository } from "./model";
import type { Translate } from "./Editor";
export interface DirectoryProfileData{department?:string;position?:string;photo?:string}
export function normalizeProperty(value:unknown,max=200):string|undefined{
 if(typeof value!=="string")return;
 const result=value.trim();
 return result&&result.length<=max&&!/[\u0000-\u001f]/.test(result)?result:undefined;
}
export function sameTenantPhoto(value:unknown,web:string):string|undefined{
 const raw=normalizeProperty(value,2000);if(!raw)return;
 try{
  const base=new URL(web),photo=new URL(raw,base);
  const own=base.hostname.toLowerCase(),host=photo.hostname.toLowerCase();
  const personal=own.endsWith(".sharepoint.com")?own.slice(0,-".sharepoint.com".length).replace(/-my$/,"")+"-my.sharepoint.com":"";
  if(photo.protocol==="https:"&&!photo.username&&!photo.password&&!photo.port&&(host===own||host===personal))return photo.href;
 }catch{return;}
}
export function DirectoryProfile({repo,id,name,t}:{repo:Repository;id:number;name:string;t:Translate}):React.ReactElement{
 const [profile,set]=React.useState<DirectoryProfileData>(),[busy,wait]=React.useState(false),[error,fail]=React.useState(false);
 const mounted=React.useRef(true);
 React.useEffect(()=>()=>{mounted.current=false},[]);
 async function load():Promise<void>{
  wait(true);fail(false);
  try{const p=await repo.directoryProfile(id);if(mounted.current)set(p);}
  catch{if(mounted.current)fail(true);}
  finally{if(mounted.current)wait(false);}
 }
 return <div>
  {!profile&&<Button disabled={busy} onClick={()=>void load()}>{t("Load directory profile","Verzeichnisprofil laden")}</Button>}
  {profile&&<div>
    {profile.photo&&<Avatar name={name} image={{src:profile.photo,referrerPolicy:"no-referrer"}}/>}
    {profile.position&&<Text block>{profile.position}</Text>}
    {profile.department&&<Text block>{profile.department}</Text>}
    {!profile.photo&&!profile.department&&!profile.position&&<Text>{t("No profile details available.","Keine Profildetails verfügbar.")}</Text>}
  </div>}
  {error&&<Text role="status">{t("Profile unavailable with current access.","Profil mit aktuellen Rechten nicht verfügbar.")}</Text>}
 </div>;
}
