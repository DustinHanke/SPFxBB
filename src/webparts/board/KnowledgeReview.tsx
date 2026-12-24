import * as React from "react";
import { Badge, Button, MessageBar, MessageBarBody, Text } from "@fluentui/react-components";
import type { Entry, SignalPage } from "./model";
import type { Context } from "./Discover";
import css from "./Board.module.scss";

export interface ReviewSource { topic: Entry; solution?: Entry; controls?: SignalPage }
const period = 90 * 86400000;
export async function reviewFingerprint(a: ReviewSource, digest: SubtleCrypto = crypto.subtle): Promise<string> {
  const part=(x:Entry)=>[x.id,x.parent,x.title,x.body,x.modified,x.version];
  const bytes=new TextEncoder().encode(JSON.stringify([part(a.topic),a.solution?part(a.solution):null]));
  const hash=await digest.digest("SHA-256",bytes);
  return Array.from(new Uint8Array(hash),n=>("0"+n.toString(16)).slice(-2)).join("");
}
export type ReviewState="unreviewed"|"current"|"changed"|"overdue"|"unknown";
export function reviewState(source:ReviewSource, fingerprint:string, now=Date.now()): {state:ReviewState; date?:string} {
  if(!source.controls || source.controls.partial || !fingerprint) return {state:"unknown"};
  const row=source.controls.rows.filter(x=>x.target==="review"&&x.topic===source.topic.id).sort((a,b)=>b.id-a.id)[0];
  if(!row || row.value==="0") return {state:"unreviewed"};
  const match=/^v1:(\d{4}-\d{2}-\d{2}):([a-f0-9]{64})$/.exec(row.value);
  if(!match) return {state:"unknown"};
  const date=Date.parse(match[1]+"T00:00:00Z");
  if(!Number.isFinite(date) || new Date(date).toISOString().slice(0,10)!==match[1] || date>now) return {state:"unknown"};
  if(match[2]!==fingerprint) return {state:"changed",date:match[1]};
  return {state:now-date >= period ? "overdue":"current",date:match[1]};
}
export function ReviewPanel({ctx,source,reload,fresh}:{ctx:Context;source:ReviewSource;reload:()=>void;fresh:()=>Promise<ReviewSource>}):React.ReactElement {
  const {t,repo,data}=ctx;
  const [fingerprint,set]=React.useState(""), [busy,wait]=React.useState(false), [error,fail]=React.useState("");
  const lock=React.useRef(false);
  React.useEffect(()=>{
    let active=true;set("");
    void reviewFingerprint(source).then(x=>{if(active)set(x)}).catch(()=>{if(active)fail(t("Review fingerprint unavailable.","Prüfsumme nicht verfügbar."))});
    return ()=>{active=false};
  },[source]);
  const status=reviewState(source,fingerprint);
  const label={
    unreviewed:t("Not reviewed","Nicht geprüft"),current:t("Reviewed revision","Geprüfte Version"),
    changed:t("Content changed since review","Inhalt seit Prüfung geändert"),overdue:t("Review overdue","Prüfung überfällig"),
    unknown:t("Review status unknown","Prüfstatus unbekannt")
  }[status.state];
  async function mark(remove:boolean):Promise<void>{
    if(lock.current || !data.admin || !source.controls || source.controls.partial || !fingerprint) return;
    lock.current=true;wait(true);fail("");
    try {
      const current=await fresh();
      if(!current.controls || current.controls.partial || await reviewFingerprint(current)!==fingerprint) throw Error("changed");
      const date=new Date().toISOString().slice(0,10);
      await repo.signal(source.topic.id,"review",remove ? "0":"v1:"+date+":"+fingerprint);
      reload();
    } catch { fail(t("Review not confirmed. Reopen the article and check its current status.","Prüfung nicht bestätigt. Artikel erneut öffnen und aktuellen Status prüfen.")); }
    finally { lock.current=false;wait(false); }
  }
  return <div>
    <div className={css.actions}>
      <Badge appearance="tint" color={status.state==="current"?"success":status.state==="changed"||status.state==="overdue"?"warning":"informative"}>{label}</Badge>
      {status.date && <Text size={200}>{status.date}</Text>}
    </div>
    <Text size={200}>{t("Owner review applies only to the displayed revision; recheck every 90 days. Not a formal approval workflow.","Prüfung durch Besitzer gilt nur für die angezeigte Version; alle 90 Tage erneut prüfen. Kein formeller Freigabeworkflow.")}</Text>
    {data.admin && !!fingerprint && source.controls && !source.controls.partial && <div className={css.actions}>
      {status.state!=="current" && <Button disabled={busy} onClick={()=>void mark(false)}>{t("Mark this revision reviewed","Diese Version als geprüft markieren")}</Button>}
      {status.state!=="unreviewed" && <Button disabled={busy} onClick={()=>void mark(true)}>{t("Clear review","Prüfung entfernen")}</Button>}
    </div>}
    {error && <MessageBar intent="warning"><MessageBarBody>{error}</MessageBarBody></MessageBar>}
  </div>;
}
