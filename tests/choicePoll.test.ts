import {webcrypto} from "node:crypto";
import {it,expect} from "vitest";
import {parseChoiceText,pollOptions,pollBody,encodePoll,ballotKey,choiceVotes} from "../src/webparts/board/ChoicePoll";
import {validSignal} from "../src/webparts/board/model";
it("validates 2–6 distinct choices and preserves the message separately",()=>{
 const opts=parseChoiceText("Teams\nSharePoint\nEmail")!;
 const body=encodePoll("Vote now.",opts);
 expect(pollOptions(body)).toEqual(opts);expect(pollBody(body)).toBe("Vote now.");
 expect(parseChoiceText("A\na")).toBeUndefined();expect(parseChoiceText("A")).toBeUndefined();
 expect(pollBody(encodePoll(body,["New","Other"]))).toBe("Vote now.");
});
it("changing options creates a different versioned ballot and validates vote values",async()=>{
 const hash=(options:string[])=>ballotKey(1,options,webcrypto.subtle as unknown as SubtleCrypto);
 const key=await hash(["A","B"]);
 expect(await hash(["B","A"])).not.toBe(key);
 expect(()=>validSignal(false,key,"1,2")).not.toThrow();
 expect(()=>validSignal(false,key,"1,1")).toThrow();
 expect(()=>validSignal(false,key,"7")).toThrow();
});
it("counts each latest eligible public ballot once, with withdrawal",()=>{
 const target="choice:1:"+"a".repeat(64),v={id:1,topic:1,target,user:1,value:"1,2",version:"1"};
 const result=choiceVotes({partial:false,rows:[v,{...v,id:2,user:2,value:"2"},{...v,id:3,value:"3"},{...v,id:4,user:2,value:""}]},target,3);
 expect(result.counts).toEqual([0,0,1]);expect(result.voters).toBe(1);
});
