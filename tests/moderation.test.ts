// @vitest-environment jsdom
import "./dom";
import {afterEach,it,expect} from "vitest";
import {MockRepository} from "../demo/MockRepository";
import {announcementIds} from "../src/webparts/board/Moderation";
import {validSignal} from "../src/webparts/board/model";
afterEach(()=>localStorage.clear());
it("moves one topic without changing its id, reply ids, or parent topic links",async()=>{
 const repo=new MockRepository(false,true),original=await repo.topic(12);
 const replies=(await repo.page("posts",12)).entries.map(x=>x.id);
 await repo.moveTopic(original,2);
 expect(await repo.topic(12)).toMatchObject({parent:2,id:12});
 expect((await repo.page("posts",12)).entries.map(x=>x.id)).toEqual(replies);
 expect((await repo.page("topics",1)).entries.some(x=>x.id===12)).toBe(false);
 expect((await repo.page("topics",2)).entries.some(x=>x.id===12)).toBe(true);
 await expect(repo.moveTopic(original,3)).rejects.toThrow("412");
 await expect(new MockRepository().moveTopic(await repo.topic(12),3)).rejects.toThrow("403");
});
it("only keeps latest live owner announcement controls",()=>{
 const a={id:1,topic:12,target:"announce",value:"1",user:1,version:"1"};
 expect(announcementIds({partial:false,rows:[a,{...a,id:2,topic:14},{...a,id:3,value:"0"}]})).toEqual([14]);
 expect(()=>validSignal(true,"announce","1")).not.toThrow();
 expect(()=>validSignal(false,"announce","1")).toThrow();
 expect(()=>validSignal(true,"announce","2")).toThrow();
});

it("uses the topic item ETag for the actual SharePoint move and rejects a missing version",async()=>{
 const {SharePointRepository}=await import("../src/webparts/board/SharePointRepository");
 const {vi}=await import("vitest");
 const fetch=vi.fn().mockResolvedValue({ok:true,status:204});
 const repo=new SharePointRepository({fetch} as unknown as ConstructorParameters<typeof SharePointRepository>[0],"https://tenant.example",{} as ConstructorParameters<typeof SharePointRepository>[2]);
 const mock=new MockRepository(false,true);
 vi.spyOn(repo,"open").mockImplementation(()=>mock.open());
 const entry={...await mock.topic(12),version:'"5"'};
 await repo.moveTopic(entry,2);
 expect(fetch).toHaveBeenCalledTimes(1);
 expect(fetch.mock.calls[0][0]).toContain("BBTopics')/items(12)");
 expect(fetch.mock.calls[0][2].headers["IF-MATCH"]).toBe('"5"');
 expect(JSON.parse(fetch.mock.calls[0][2].body)).toEqual({BBParentId:2});
 await expect(repo.moveTopic({...entry,version:"*"},2)).rejects.toThrow("Missing ETag");
 expect(fetch).toHaveBeenCalledTimes(1);
});
