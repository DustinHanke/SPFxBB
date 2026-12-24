// @vitest-environment jsdom
import "./dom";
import {afterEach,it,expect,vi} from "vitest";
import type {SPHttpClient} from "@microsoft/sp-http";
import {SharePointRepository} from "../src/webparts/board/SharePointRepository";
import {MockRepository} from "../demo/MockRepository";
afterEach(()=>localStorage.clear());
it("uses the item ETag for a non-destructive forum change",async()=>{
 const fetch=vi.fn().mockResolvedValueOnce({ok:true,status:200,headers:new Headers({ETag:'"5"'}),json:async()=>({Id:3,Title:"Old",BBCategory:"IT",BBText:"Old description"})}).mockResolvedValueOnce({ok:true,status:204});
 const repo=new SharePointRepository({fetch} as unknown as SPHttpClient,"https://tenant.example",{} as Parameters<SPHttpClient["fetch"]>[1]);
 const row=await repo.forum(3);
 await repo.updateForum(row,"IT / Support","New title","New description");
 expect(fetch.mock.calls[1][0]).toContain("BBForums')/items(3)");
 expect(fetch.mock.calls[1][2].headers["IF-MATCH"]).toBe('"5"');
 expect(JSON.parse(fetch.mock.calls[1][2].body)).toEqual({Title:"New title",BBCategory:"IT / Support",BBText:"New description"});
 await expect(repo.updateForum({...row,version:"*"},"IT","Title","Description")).rejects.toThrow("Missing ETag");
 expect(fetch).toHaveBeenCalledTimes(2);
});
it("owner can rename and move a forum while old topic ids remain stable; stale revision and member writes fail",async()=>{
 const repo=new MockRepository(false,true);
 const original=await repo.forum(3);
 await repo.updateForum(original,"Knowledge exchange / Microsoft 365","Renamed","New description");
 expect((await repo.open()).forums.find(f=>f.id===3)).toMatchObject({title:"Renamed"});
 expect((await repo.topic(14)).parent).toBe(3);
 await expect(repo.updateForum(original,"Old","Old","Old")).rejects.toThrow("412");
 await expect(new MockRepository().updateForum(await repo.forum(3),"Other","Other","Other")).rejects.toThrow("403");
});
