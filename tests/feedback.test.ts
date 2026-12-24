import {it,expect} from "vitest";
import {helpfulVotes} from "../src/webparts/board/KnowledgeFeedback";
import {validSignal} from "../src/webparts/board/model";
it("tallies one newest vote per identity and revision, honors withdrawal",()=>{
 const target="helpful:14:"+"a".repeat(64),v={id:1,topic:14,target,user:1,value:"yes",version:"1"};
 const r=helpfulVotes({partial:false,rows:[v,{...v,id:2,user:2,value:"no"},{...v,id:3,value:""},{...v,id:4,target:"helpful:14:"+"b".repeat(64)}]},target);
 expect(r.yes).toBe(0);expect(r.no).toBe(1);
 expect(()=>validSignal(false,target,"yes")).not.toThrow();
 expect(()=>validSignal(true,target,"yes")).toThrow();
});
