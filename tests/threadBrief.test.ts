// @vitest-environment jsdom
import "./dom";
import {it,expect,vi,afterEach} from "vitest";
import {MockRepository} from "../demo/MockRepository";
import {buildBrief,briefText,excerpt} from "../src/webparts/board/ThreadBrief";
afterEach(()=>{localStorage.clear();vi.restoreAllMocks();});
it("reads source excerpts and references the verified accepted answer",async()=>{
 const repo=new MockRepository();
 const topic=await repo.topic(14);
 const brief=await buildBrief(repo,topic);
 expect(brief.accepted?.parent).toBe(14);
 expect(brief.partial).toBe(false);
 const text=briefText(brief,"https://tenant.example/sites/a/SitePages/board.aspx?secret=x");
 expect(text).toContain(brief.accepted!.body);
 expect(text).toContain("#bb/3/14/"+(brief.accepted!.id-1));
 expect(text).not.toContain("secret=x");
 expect(excerpt("a".repeat(501))).toHaveLength(501);
});
it("does not imply a solution from partial or cross-thread controls",async()=>{
 const repo=new MockRepository();
 const topic=await repo.topic(14);
 vi.spyOn(repo,"signals").mockResolvedValue({partial:true,rows:[]});
 expect(await buildBrief(repo,topic)).toMatchObject({answerUnknown:true,accepted:undefined});
});
it("caps reads at 50 replies and reports incomplete results",async()=>{
 const repo=new MockRepository();
 const topic=await repo.topic(14);
 vi.spyOn(repo,"page").mockImplementation(async(_kind,_parent,cursor=0)=>({entries:Array.from({length:10},(_,i)=>({...topic,id:cursor+i+1,parent:topic.id})),next:cursor+10}));
 const b=await buildBrief(repo,topic);
 expect(b.replies).toHaveLength(50);
 expect(b.partial).toBe(true);
 expect(repo.page).toHaveBeenCalledTimes(5);
});
it("rejects foreign reply rows rather than exposing their text",async()=>{
 const repo=new MockRepository();const topic=await repo.topic(14);
 vi.spyOn(repo,"page").mockResolvedValue({entries:[{...topic,parent:99}]});
 await expect(buildBrief(repo,topic)).rejects.toThrow("Invalid reply page");
});
