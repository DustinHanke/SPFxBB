import * as React from "react";
import { Button, Card, Field, Input, MessageBar, MessageBarBody, Select, Subtitle2, Textarea } from "@fluentui/react-components";
import type { Context } from "./Discover";
import type { ForumRevision } from "./model";
import { explain } from "./errors";
import css from "./Board.module.scss";
export function ForumManager({ctx,onSaved}:{ctx:Context;onSaved:()=>void}):React.ReactElement|null{
 const {repo,data,t}=ctx;
 const [id,select]=React.useState(0),[revision,set]=React.useState<ForumRevision>();
 const [title,name]=React.useState(""),[category,path]=React.useState(""),[description,describe]=React.useState("");
 const [busy,wait]=React.useState(false),[error,fail]=React.useState(""),[tick,reload]=React.useState(0);
 const lock=React.useRef(false);
 React.useEffect(()=>{
  let active=true;set(undefined);fail("");
  if(!id||!data.admin)return;
  wait(true);
  void (async()=>{
    try {const row=await repo.forum(id);if(active){set(row);name(row.title);path(row.category);describe(row.description);}}
    catch(e){if(active)fail(explain(e as Error,t));}
    finally{if(active)wait(false);}
  })();
  return()=>{active=false};
 },[id,repo,data.admin,tick]);
 if(!data.admin)return null;
 async function apply(event:React.FormEvent):Promise<void>{
  event.preventDefault();
  if(lock.current||!revision||busy||!revision.version.trim()||revision.version.trim()==="*")return;
  lock.current=true;wait(true);fail("");
  try{await repo.updateForum(revision,category,title,description);select(0);set(undefined);onSaved();}
  catch(e){fail(explain(e as Error,t));}
  finally{lock.current=false;wait(false);}
 }
 return <Card appearance="outline">
  <Subtitle2 as="h3">{t("Edit existing forum","Vorhandenes Forum bearbeiten")}</Subtitle2>
  <Field label={t("Forum to edit","Forum zur Bearbeitung")}>
   <Select value={String(id)} disabled={busy} onChange={(_,choice)=>select(Number(choice.value))}>
    <option value="0">{t("Select a forum","Forum auswählen")}</option>
    {data.forums.map(f=><option key={f.id} value={f.id}>{f.category} · {f.title}</option>)}
   </Select>
  </Field>
  {revision&&<form onSubmit={apply}>
   <Field label={t("New category path","Neuer Kategoriepfad")} hint={t("Use a spaced slash for nested folders.","Schrägstrich mit Leerzeichen für Unterkategorien.")}><Input required maxLength={80} value={category} onChange={(_,d)=>path(d.value)} disabled={busy}/></Field>
   <Field label={t("New forum name","Neuer Forenname")}><Input required maxLength={120} value={title} onChange={(_,d)=>name(d.value)} disabled={busy}/></Field>
   <Field label={t("New description","Neue Beschreibung")}><Textarea required maxLength={500} value={description} onChange={(_,d)=>describe(d.value)} disabled={busy}/></Field>
   {(!revision.version.trim()||revision.version.trim()==="*")&&<MessageBar intent="warning"><MessageBarBody>{t("No usable version returned; editing is blocked.","Keine nutzbare Version; Bearbeitung ist gesperrt.")}</MessageBarBody></MessageBar>}
   <div className={css.actions}>
    <Button type="submit" appearance="primary" disabled={busy||!revision.version.trim()||revision.version.trim()==="*"||!title.trim()||!category.trim()||!description.trim()}>{t("Save forum changes","Forenänderungen speichern")}</Button>
    <Button type="button" disabled={busy} onClick={()=>reload(v=>v+1)}>{t("Reload current forum","Aktuelles Forum neu laden")}</Button>
   </div>
  </form>}
  {error&&<MessageBar intent="error"><MessageBarBody>{error}</MessageBarBody></MessageBar>}
 </Card>;
}
