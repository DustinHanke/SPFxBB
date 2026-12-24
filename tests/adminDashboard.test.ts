import { expect,it } from "vitest";
import { forumMetrics,metricsCsv } from "../src/webparts/board/AdminDashboard";
import type { Snapshot } from "../src/webparts/board/activity";
const entry=(id:number,parent:number,title:string,created:string,owner=1)=>({id,parent,title,created,owner,author:"test"});
const forums=[{id:1,title:"=1+1",category:"HR, \"people\"",description:""}];
const s:Snapshot={partial:false,topics:[entry(1,1,"[Q] Open","2026-01-01T10:00:00Z"),entry(2,1,"[Q] Solved","2026-01-01T10:00:00Z"),entry(8,2,"Unknown","2026-01-01T10:00:00Z")],posts:[entry(7,1,"","2026-01-01T10:30:00Z",2),entry(8,1,"","2026-01-01T11:30:00Z",2),entry(9,2,"","2026-01-01T11:30:00Z",3),entry(10,8,"","2026-01-01T10:00:00Z",4)]};
it("computes aggregate metrics from visible forum and first observed replies only",()=>{
  const [row]=forumMetrics(s,forums,{partial:false,rows:[{id:1,topic:2,target:"answer",value:"9",version:"1",user:1}]});
  expect(row).toMatchObject({topics:2,replies:3,contributors:3,questions:2,markedSolved:1,medianObservedReplyMinutes:60});
});
it("does not claim solved counts when controls are missing or partial",()=>{
  expect(forumMetrics(s,forums)[0].markedSolved).toBeUndefined();
  expect(forumMetrics(s,forums,{partial:true,rows:[]})[0].markedSolved).toBeUndefined();
});
it("exports aggregate CSV and protects against spreadsheet formula injection",()=>{
  const csv=metricsCsv(forumMetrics(s,forums),true);
  expect(csv).toContain('"\'=1+1"');
  expect(csv).toContain('"HR, ""people"""');
  expect(csv).not.toContain("test");
  expect(csv).toContain('"true"');
});
