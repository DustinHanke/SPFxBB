import * as React from "react";
import { Button, Card, MessageBar, MessageBarBody, Subtitle2, Text } from "@fluentui/react-components";
import type { Context } from "./Discover";
import { localPersonalState, replaceLocalPersonalState, PersonalState, PersonalRecord } from "./PersonalState";
import { explain } from "./errors";
import css from "./Board.module.scss";
export function PersonalSync({ctx,changed}:{ctx:Context;changed:()=>void}):React.ReactElement{
 const {repo,data,t}=ctx;
 const [open,toggle]=React.useState(false),[busy,wait]=React.useState(false),[record,set]=React.useState<PersonalRecord|null|undefined>(),[local,setLocal]=React.useState<PersonalState>(),[error,fail]=React.useState(""),[note,setNote]=React.useState("");
 const lock=React.useRef(false);
 async function read():Promise<void>{
  if(lock.current)return;lock.current=true;wait(true);fail("");setNote("");set(undefined);
  try{const current=await repo.personalState();setLocal(localPersonalState(repo.scope,data.user));set(current);}
  catch(e){fail(explain(e as Error,t));}
  finally{lock.current=false;wait(false);}
 }
 async function upload():Promise<void>{
  if(lock.current||record===undefined||!data.write)return;
  lock.current=true;wait(true);fail("");setNote("");
  try{const current=localPersonalState(repo.scope,data.user);await repo.savePersonalState(current,record);set(await repo.personalState());setLocal(current);setNote(t("Server copy saved.","Serverkopie gespeichert."));}
  catch(e){fail(explain(e as Error,t)+" "+t("Refresh before retrying.","Vor erneutem Versuch aktualisieren."));}
  finally{lock.current=false;wait(false);}
 }
 function download():void{
  if(!record||busy)return;
  fail("");setNote("");
  try{replaceLocalPersonalState(repo.scope,data.user,record.state);setLocal(localPersonalState(repo.scope,data.user));changed();setNote(t("Device copy replaced.","Gerätekopie ersetzt."));}
  catch{fail(t("Device update incomplete. Check browser storage and retry.","Geräteaktualisierung unvollständig. Browserspeicher prüfen und erneut versuchen."));}
 }
 const describe=(s:PersonalState)=>s.saved.length+" "+t("saved","gemerkt")+" · "+s.watch.length+" "+t("followed","abonniert")+" · "+s.seen.length+" "+t("read markers","Lesemarker");
 return <div>
  <Button aria-expanded={open} onClick={()=>{toggle(!open);if(!open)void read();}}>{t("Cross-device sync","Geräteübergreifende Synchronisierung")}</Button>
  {open&&<Card appearance="outline">
   <Subtitle2>{t("Optional personal state sync","Optionale Synchronisierung persönlicher Einstellungen")}</Subtitle2>
   <Text>{t("Manual snapshot sync using the optional own-item SharePoint list. Site owners can access server records; topic contents are not stored. Each replace action overwrites that copy, not a merge.","Manueller Snapshot-Abgleich über die optionale SharePoint-Liste mit eigenen Elementen. Websitebesitzer können Servereinträge lesen; keine Beitragsinhalte gespeichert. Ersetzen überschreibt die jeweilige Kopie, keine Zusammenführung.")}</Text>
   {busy&&<Text role="status">{t("Checking…","Prüfung läuft…")}</Text>}
   {local&&<Text>{t("This device","Dieses Gerät")}: {describe(local)}</Text>}
   {record!==undefined&&<Text>{t("SharePoint copy","SharePoint-Kopie")}: {record?describe(record.state):t("None yet","Noch keine")}</Text>}
   <div className={css.actions}>
    <Button disabled={busy||record===undefined||!data.write} onClick={()=>void upload()}>{t("Replace server copy with this device","Serverkopie durch dieses Gerät ersetzen")}</Button>
    <Button disabled={busy||!record} onClick={download}>{t("Replace this device with server copy","Dieses Gerät durch Serverkopie ersetzen")}</Button>
    <Button disabled={busy} onClick={()=>void read()}>{t("Refresh sync status","Synchronisierungsstatus aktualisieren")}</Button>
   </div>
   {note&&<Text role="status">{note}</Text>}
   {error&&<MessageBar intent="warning"><MessageBarBody>{error}</MessageBarBody></MessageBar>}
  </Card>}
 </div>;
}
