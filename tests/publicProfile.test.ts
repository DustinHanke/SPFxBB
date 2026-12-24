// @vitest-environment jsdom
import {it,expect,afterEach,vi} from "vitest";
import {validPublicProfile,parseRanks,rankTitle,acceptsPublicProfileStore} from "../src/webparts/board/PublicProfile";
import {MockRepository} from "../demo/MockRepository";
import {SharePointRepository} from "../src/webparts/board/SharePointRepository";
const meta={BaseTemplate:100,ReadSecurity:1,WriteSecurity:2,EnableVersioning:true,EffectiveBasePermissions:{Low:7}};
const fields=[{InternalName:"Title",TypeAsString:"Text",Indexed:true,EnforceUniqueValues:true},{InternalName:"BBText",TypeAsString:"Note"}];
afterEach(()=>localStorage.clear());
it("validates plain public bio and interest limits",()=>{
 expect(validPublicProfile({bio:" About ",tags:["IT","Design"]})).toEqual({bio:"About",tags:["IT","Design"]});
 expect(()=>validPublicProfile({bio:"x".repeat(601),tags:[]})).toThrow();
 expect(()=>validPublicProfile({bio:"",tags:["IT"," it "]})).toThrow();
 expect(()=>validPublicProfile({bio:"",tags:Array(6).fill("a")})).toThrow();
});
it("requires a public-read own-write list, versioning and unique title",()=>{
 expect(acceptsPublicProfileStore(meta,fields)).toBe(true);
 expect(acceptsPublicProfileStore({...meta,WriteSecurity:1},fields)).toBe(false);
 expect(acceptsPublicProfileStore({...meta,ReadSecurity:2},fields)).toBe(false);
 expect(acceptsPublicProfileStore(meta,[{...fields[0],EnforceUniqueValues:false},fields[1]])).toBe(false);
});
it("configurable ranks are sorted and derive display labels only",()=>{
 const ranks=parseRanks('[{"minimum":10,"label":"Champion"},{"minimum":2,"label":"Helper"}]')!;
 expect(rankTitle(1,ranks)).toBeUndefined();expect(rankTitle(2,ranks)).toBe("Helper");expect(rankTitle(15,ranks)).toBe("Champion");
 expect(parseRanks('[{"minimum":2,"label":"A"},{"minimum":2,"label":"B"}]')).toBeUndefined();
 expect(parseRanks("invalid")).toBeUndefined();
});
it("member edits own profile, reader reads but cannot write and stale copies fail",async()=>{
 const repo=new MockRepository();
 await repo.savePublicProfile({bio:"Hello",tags:["Design"]},null);
 const original=await repo.publicProfile(1);
 expect((await new MockRepository(true).publicProfile(1))?.profile.bio).toBe("Hello");
 await repo.savePublicProfile({bio:"Changed",tags:[]},original);
 await expect(repo.savePublicProfile({bio:"Stale",tags:[]},original)).rejects.toThrow("412");
 await expect(new MockRepository(true).savePublicProfile({bio:"Reader",tags:[]},await repo.publicProfile(1))).rejects.toThrow("403");
 await expect(repo.savePublicProfile({bio:"Spoof",tags:[]},{...original!,owner:2})).rejects.toThrow("403");
});
it("never reads profile rows when native writes are not restricted to own items",async()=>{
 const fetch=vi.fn().mockImplementation(async(url:string)=>{
   const value=url.includes("currentuser")?{Id:1}:url.includes("/fields?")?{value:fields}:{...meta,WriteSecurity:1};
   return {ok:true,status:200,headers:new Headers(),json:async()=>value};
 });
 const repo=new SharePointRepository({fetch} as unknown as ConstructorParameters<typeof SharePointRepository>[0],"https://tenant.example",{} as ConstructorParameters<typeof SharePointRepository>[2]);
 await expect(repo.publicProfile(1)).rejects.toThrow("profile.config");
 expect(fetch.mock.calls.some((c)=>String(c[0]).includes("/items"))).toBe(false);
});
it("validates owner identity from SharePoint before allowing an edit with the precise ETag",async()=>{
 const row={Id:7,Title:"user-1",Author:{Id:1,Title:"Person"},BBText:JSON.stringify({bio:"old",tags:[]}),"@odata.etag":'"3"'};
 const fetch=vi.fn().mockImplementation(async(url:string,_config:unknown,options:{method:string})=>{
  if(options.method==="POST")return {ok:true,status:204};
  const data=url.includes("currentuser")?{Id:1}:url.includes("/fields?")?{value:fields}:url.includes("/items(7)")?row:url.includes("/items?")?{value:[row]}:meta;
  return {ok:true,status:200,headers:new Headers(),json:async()=>data};
 });
 const repo=new SharePointRepository({fetch} as unknown as ConstructorParameters<typeof SharePointRepository>[0],"https://tenant.example",{} as ConstructorParameters<typeof SharePointRepository>[2]);
 const record=await repo.publicProfile(1);expect(record).toMatchObject({id:7,owner:1,version:'"3"'});
 await repo.savePublicProfile({bio:"new",tags:["IT"]},record);
 const write=fetch.mock.calls.find(c=>c[2].method==="POST")!;
 expect(write[0]).toContain("BBProfiles')/items(7)");
 expect((write[2] as unknown as {headers:Record<string,string>}).headers["IF-MATCH"]).toBe('"3"');
 row.Author.Id=2;await expect(repo.publicProfile(1)).rejects.toThrow("403");
});
