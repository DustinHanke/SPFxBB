// @vitest-environment jsdom
import "./dom";
import {it,expect,afterEach,vi} from "vitest";
import {archivedIds} from "../src/webparts/board/Archive";
import {MockRepository} from "../demo/MockRepository";
import {validSignal,renamedTopicTitle} from "../src/webparts/board/model";
import {SharePointRepository} from "../src/webparts/board/SharePointRepository";
import {eventCsv} from "../src/webparts/board/ModerationHistory";
afterEach(()=>localStorage.clear());
it("uses the last archive action and preserves topic content and IDs",async()=>{
 const repo=new MockRepository(false,true),original=await repo.topic(12);
 await repo.signal(12,"archive","1");
 expect(archivedIds(await repo.signals(0,true)).has(12)).toBe(true);
 expect(await repo.topic(12)).toEqual(original);
 await repo.signal(12,"archive","0");
 expect(archivedIds(await repo.signals(0,true)).has(12)).toBe(false);
 expect((await repo.signals(12,true)).rows.filter(x=>x.target==="archive")).toHaveLength(2);
 await expect(new MockRepository().signal(12,"archive","1")).rejects.toThrow("403");
 expect(()=>validSignal(true,"archive","1")).not.toThrow();
 expect(()=>validSignal(false,"archive","1")).toThrow();
 expect(()=>validSignal(true,"archive","2")).toThrow();
});
it("renames with original type prefix, no ID/reply changes, and records the prior title",async()=>{
 const member=new MockRepository();
 const id=await member.create("topics",1,"Message","[Q] Old title");
 const original=await member.topic(id);
 await member.renameTopic(original,"New title");
 expect(await member.topic(id)).toMatchObject({id,parent:1,title:"[Q] New title",body:"Message"});
 await expect(member.renameTopic(original,"Other")).rejects.toThrow("412");
 await expect(member.renameTopic(await member.topic(12),"Other")).rejects.toThrow("403");
 expect(renamedTopicTitle("[Poll] Old","New")).toBe("[Poll] New");
 expect((await member.versions("topics",id)).rows.some(x=>x.title==="[Q] Old title")).toBe(true);
});
it("writes title only from the actual original SharePoint ETag",async()=>{
 const fetch=vi.fn().mockResolvedValue({ok:true,status:204});
 const mock=new MockRepository(false,true);
 const repo=new SharePointRepository({fetch} as unknown as ConstructorParameters<typeof SharePointRepository>[0],"https://tenant.example",{} as ConstructorParameters<typeof SharePointRepository>[2]);
 vi.spyOn(repo,"open").mockImplementation(()=>mock.open());
 const original={...await mock.topic(12),title:"[Guide] Old",version:'"5"'};
 await repo.renameTopic(original,"New");
 expect(fetch.mock.calls[0][0]).toContain("BBTopics')/items(12)");
 expect(fetch.mock.calls[0][2].headers["IF-MATCH"]).toBe('"5"');
 expect(JSON.parse(fetch.mock.calls[0][2].body)).toEqual({Title:"[Guide] New"});
 await expect(repo.renameTopic({...original,version:"*"},"Oops")).rejects.toThrow("Missing ETag");
 expect(fetch).toHaveBeenCalledTimes(1);
});
it("exports observed control metadata without review fingerprints and escapes spreadsheet formulas",async()=>{
 const repo=new MockRepository(false,true);
 const row={...await repo.topic(12),title:"=1+1"};
 const text=eventCsv([{id:1,topic:12,target:"review",value:"v1:2026-01-01:"+"a".repeat(64),version:"1",user:1,author:"@person"}],[row],x=>x);
 expect(text).toContain("'=1+1");expect(text).toContain("'@person");expect(text).not.toContain("a".repeat(64));
});
it("version history falls back on unsupported field selection, not on missing items",async()=>{
 const fetch=vi.fn().mockResolvedValueOnce({ok:false,status:400,headers:new Headers()})
  .mockResolvedValueOnce({ok:true,status:200,headers:new Headers(),json:async()=>({value:[{VersionLabel:"1",BBText:"Old body",Created:"2026-01-01",CreatedBy:{Title:"Jamie"}}]})});
 const repo=new SharePointRepository({fetch} as unknown as ConstructorParameters<typeof SharePointRepository>[0],"https://tenant.example",{} as ConstructorParameters<typeof SharePointRepository>[2]);
 expect((await repo.versions("topics",12)).rows[0]).toMatchObject({text:"Old body"});
 expect(fetch).toHaveBeenCalledTimes(2);
 expect(fetch.mock.calls[0][0]).toContain("BBText,Title,BBParentId");
 expect(fetch.mock.calls[1][0]).not.toContain("BBText,Title,BBParentId");
});
