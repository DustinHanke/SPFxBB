import {it,expect} from "vitest";
import {personalContributions} from "../src/webparts/board/MyActivity";
import type {Snapshot} from "../src/webparts/board/activity";
const entry=(id:number,parent:number,owner:number,title="",created="2026-01-01")=>({id,parent,owner,title,author:"Same name",created});
const s:Snapshot={partial:false,topics:[entry(1,1,1,"[Q] Question"),entry(2,1,2,"Other topic"),entry(3,2,1,"Hidden")],posts:[entry(1,2,1,"","2026-01-03"),entry(2,1,2),entry(3,3,1),entry(4,99,1)]};
it("uses the current numeric identity, not display name, and excludes inaccessible forums and orphan replies",()=>{
 expect(personalContributions(s,1,[1],"all").map(x=>[x.topic.id,x.reply])).toEqual([[2,true],[1,false]]);
 expect(personalContributions(s,0,[1],"all")).toEqual([]);
});
it("filters by contribution type",()=>{
 expect(personalContributions(s,1,[1],"questions").map(x=>x.topic.id)).toEqual([1]);
 expect(personalContributions(s,1,[1],"replies").map(x=>x.topic.id)).toEqual([2]);
});
