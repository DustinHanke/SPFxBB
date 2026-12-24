import type {Signal,SignalPage} from './model';
export type PublicationStage='draft'|'review'|'published'|'withdrawn';
export interface PublicationRecord {stage:PublicationStage;owner:number;due:string;fingerprint:string}
export function validDate(s:string):boolean{if(!/^\d{4}-\d{2}-\d{2}$/.test(s))return false;const n=Date.parse(s+'T00:00:00Z');return Number.isFinite(n)&&new Date(n).toISOString().slice(0,10)===s;}
export function parsePublication(s:string):PublicationRecord|undefined{const m=/^v1:(draft|review|published|withdrawn):([1-9]\d*):(\d{4}-\d{2}-\d{2}):([a-f0-9]{64})$/.exec(s);return m&&Number.isSafeInteger(Number(m[2]))&&validDate(m[3])?{stage:m[1] as PublicationStage,owner:Number(m[2]),due:m[3],fingerprint:m[4]}:undefined;}
export function encodePublication(x:PublicationRecord):string{const s=['v1',x.stage,x.owner,x.due,x.fingerprint].join(':');if(!parsePublication(s))throw Error('Invalid publication record');return s;}
export function currentPublication(page:SignalPage,topic:number):Signal|undefined{return page.rows.filter(x=>x.target==='publication'&&x.topic===topic).sort((a,b)=>b.id-a.id)[0];}
export type PublicationHealth='untracked'|'draft'|'review'|'published'|'withdrawn'|'changed'|'overdue'|'unknown'|'review-required';
export function publicationHealth(record:PublicationRecord|undefined,fingerprint:string,review:string,partial:boolean,today=new Date().toISOString().slice(0,10)):PublicationHealth{
 if(partial||!fingerprint)return 'unknown';if(!record)return 'untracked';if(record.stage==='withdrawn')return 'withdrawn';if(record.fingerprint!==fingerprint)return 'changed';if(record.stage!=='published')return record.stage;
 if(record.due<today)return 'overdue';if(review!=='current')return 'review-required';return 'published';
}
