import {webcrypto} from "node:crypto";
import {it,expect} from "vitest";
import {reviewFingerprint,reviewState} from "../src/webparts/board/KnowledgeReview";
import {validSignal,controlTarget} from "../src/webparts/board/model";
import type {Entry,SignalPage} from "../src/webparts/board/model";
const row:Entry={id:1,parent:1,title:"[Guide] Install",body:"Follow these steps",created:"2026-01-01",modified:"2026-01-01",owner:1,author:"Test",version:"1"};
const empty:SignalPage={rows:[],partial:false};
const hash=(topic:Entry,solution?:Entry)=>reviewFingerprint({topic,solution},webcrypto.subtle as unknown as SubtleCrypto);
it("binds review to the exact source revision and selected answer",async()=>{
 const h=await hash(row);
 expect(h).toMatch(/^[a-f0-9]{64}$/);
 expect(await hash({...row,body:"changed"})).not.toBe(h);
 expect(await hash({...row,version:"2"})).not.toBe(h);
 expect(await hash(row,{...row,id:2,parent:1})).not.toBe(h);
});
it("distinguishes current, changed, overdue, revoked and unknown review",async()=>{
 const h=await hash(row);
 const controls={rows:[{id:1,topic:1,user:1,target:"review",value:"v1:2026-01-01:"+h,version:"1"}],partial:false};
 const now=Date.parse("2026-02-01");
 expect(reviewState({topic:row,controls},h,now).state).toBe("current");
 expect(reviewState({topic:row,controls},await hash({...row,body:"changed"}),now).state).toBe("changed");
 expect(reviewState({topic:row,controls},h,Date.parse("2026-05-01")).state).toBe("overdue");
 expect(reviewState({topic:row,controls:{...controls,partial:true}},h,now).state).toBe("unknown");
 expect(reviewState({topic:row,controls:{...controls,rows:[...controls.rows,{...controls.rows[0],id:2,value:"0"}]}},h,now).state).toBe("unreviewed");
 expect(reviewState({topic:row,controls:empty},h,now).state).toBe("unreviewed");
});
it("only accepts versioned review records as owner controls",()=>{
 expect(controlTarget("review")).toBe(true);
 expect(()=>validSignal(true,"review","v1:2026-01-01:"+"a".repeat(64))).not.toThrow();
 expect(()=>validSignal(false,"review","0")).toThrow();
 expect(()=>validSignal(true,"review","approved")).toThrow();
});
