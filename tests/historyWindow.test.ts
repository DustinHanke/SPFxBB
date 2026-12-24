// @vitest-environment jsdom
import {it,expect,vi} from "vitest";
import {boundedHistory} from "../src/webparts/board/HistoryWindow";
import {SharePointRepository} from "../src/webparts/board/SharePointRepository";
const ids=(...ids:number[])=>ids.map(id=>({id}));
it("exhausts short continued pages using the last observed ID, never a continuation URL",async()=>{
 const read=vi.fn().mockResolvedValueOnce({rows:ids(9,8),more:true}).mockResolvedValueOnce({rows:ids(7),more:false});
 expect(await boundedHistory(read,10,5)).toEqual({rows:ids(9,8,7),partial:false});
 expect(read.mock.calls.map(c=>c[0])).toEqual([undefined,8]);
});
it("marks bounded scans partial and catches non-monotonic rows or no-progress continuation",async()=>{
 expect(await boundedHistory(async()=>({rows:ids(5,4,3),more:true}),2,2)).toEqual({rows:ids(5,4),partial:true});
 await expect(boundedHistory(async()=>({rows:ids(5,5),more:false}),10,5)).rejects.toThrow("history.invalid");
 await expect(boundedHistory(async()=>({rows:[],more:true}),10,5)).rejects.toThrow("history.invalid");
});
it("stops further page reads after cancellation",async()=>{
 const controller=new AbortController();
 const read=vi.fn().mockImplementation(async()=>{controller.abort();return {rows:ids(5),more:true};});
 await expect(boundedHistory(read,10,5,controller.signal)).rejects.toThrow("history.cancelled");
 expect(read).toHaveBeenCalledTimes(1);
});
it("reads native SharePoint history using descending ID cursor and no post bodies",async()=>{
 const fetch=vi.fn().mockImplementation(async(url:string)=>{
   const isTopic=url.includes("BBTopics");
   const row={Id:7,Title:"title",Created:"2026-01-01",BBParentId:1,Author:{Id:2,Title:"A"}};
   const data=isTopic&&!url.includes("Id lt")?{value:[row],"@odata.nextLink":"https://untrusted.invalid/next"}:isTopic?{value:[{...row,Id:6}]}:{value:[]};
   return {ok:true,status:200,headers:new Headers(),json:async()=>data};
 });
 const repo=new SharePointRepository({fetch} as unknown as ConstructorParameters<typeof SharePointRepository>[0],"https://tenant.example",{} as ConstructorParameters<typeof SharePointRepository>[2]);
 const result=await repo.historyWindow(undefined,false);
 expect(result.snapshot.topics.map(x=>x.id)).toEqual([6,7]);
 expect(result.snapshot.partial).toBe(false);
 expect(fetch.mock.calls.some(c=>String(c[0]).includes("Id lt 7"))).toBe(true);
 expect(fetch.mock.calls.some(c=>String(c[0]).includes("untrusted.invalid"))).toBe(false);
 expect(fetch.mock.calls.some(c=>String(c[0]).includes("BBReactions"))).toBe(false);
 const topics=fetch.mock.calls.filter(c=>String(c[0]).includes("BBTopics"));
 expect(topics.every(c=>!String(c[0]).includes("BBText"))).toBe(true);
});
it("limits pathological tiny continued pages even before the record cap",async()=>{
 let id=1000;
 const read=vi.fn().mockImplementation(async()=>({rows:[{id:id--}],more:true}));
 const result=await boundedHistory(read,100,20);
 expect(read).toHaveBeenCalledTimes(15);
 expect(result.rows).toHaveLength(15);
 expect(result.partial).toBe(true);
});
