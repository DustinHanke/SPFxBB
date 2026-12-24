// @vitest-environment jsdom
import {it,expect,afterEach,vi} from "vitest";
import {acceptsPersonalStore,localPersonalState,replaceLocalPersonalState,validatePersonalState} from "../src/webparts/board/PersonalState";
import {MockRepository} from "../demo/MockRepository";
import {SharePointRepository} from "../src/webparts/board/SharePointRepository";
const state={saved:[1,3],watch:[2],seen:[{topic:1,reply:8}]};
const meta={BaseTemplate:100,ReadSecurity:2,WriteSecurity:2,EnableVersioning:true,EffectiveBasePermissions:{Low:7}};
const fields=[{InternalName:"Title",TypeAsString:"Text",Indexed:true,EnforceUniqueValues:true},{InternalName:"BBText",TypeAsString:"Note"}];
afterEach(()=>localStorage.clear());
it("fails closed unless the list is own-item-only and the title unique",()=>{
 expect(acceptsPersonalStore(meta,fields)).toBe(true);
 expect(acceptsPersonalStore({...meta,ReadSecurity:1},fields)).toBe(false);
 expect(acceptsPersonalStore({...meta,WriteSecurity:1},fields)).toBe(false);
 expect(acceptsPersonalStore(meta,[{...fields[0],EnforceUniqueValues:false},fields[1]])).toBe(false);
 expect(()=>validatePersonalState({...state,saved:[1,1]})).toThrow("personal.invalid");
});
it("round-trips only the current site and user IDs, preserves other identities",()=>{
 replaceLocalPersonalState("site",1,state);
 replaceLocalPersonalState("site",2,{saved:[99],watch:[],seen:[]});
 expect(localPersonalState("site",1)).toEqual(state);
 expect(localPersonalState("site",2).saved).toEqual([99]);
 expect(localPersonalState("other",1).saved).toEqual([]);
 replaceLocalPersonalState("site",1,{saved:[],watch:[],seen:[]});
 expect(localPersonalState("site",1)).toEqual({saved:[],watch:[],seen:[]});
 expect(localPersonalState("site",2).saved).toEqual([99]);
});
it("checks optimistic versions in mock sync and refuses reader writes",async()=>{
 const repo=new MockRepository();
 await repo.savePersonalState(state,null);
 const record=await repo.personalState();
 expect(record?.state).toEqual(state);
 await repo.savePersonalState({...state,saved:[5]},record);
 await expect(repo.savePersonalState(state,record)).rejects.toThrow("412");
 await expect(new MockRepository(true).savePersonalState(state,await repo.personalState())).rejects.toThrow("403");
});
it("never reads personal rows if server metadata allows users to read others' items",async()=>{
 const fetch=vi.fn().mockImplementation(async(url:string)=>{
   const value=url.includes("currentuser")?{Id:1}:url.includes("/fields?")?{value:fields}:{...meta,ReadSecurity:1};
   return {ok:true,status:200,headers:new Headers(),json:async()=>value};
 });
 const repo=new SharePointRepository({fetch} as unknown as ConstructorParameters<typeof SharePointRepository>[0],"https://tenant.example",{} as ConstructorParameters<typeof SharePointRepository>[2]);
 await expect(repo.personalState()).rejects.toThrow("personal.config");
 expect(fetch.mock.calls.some((c)=>String(c[0]).includes("/items"))).toBe(false);
});

it("reads the current author's row and uses its exact version for conflict-safe saves",async()=>{
 const row={Id:7,Title:"user-1",Author:{Id:1},BBText:JSON.stringify(state),"@odata.etag":'"3"'};
 const fetch=vi.fn().mockImplementation(async(url:string,_config:unknown,options:{method:string})=>{
  if(options.method==="POST")return {ok:true,status:204};
  const data=url.includes("currentuser")?{Id:1}:url.includes("/fields?")?{value:fields}:url.includes("/items(7)")?row:url.includes("/items?")?{value:[row]}:meta;
  return {ok:true,status:200,headers:new Headers(),json:async()=>data};
 });
 const repo=new SharePointRepository({fetch} as unknown as ConstructorParameters<typeof SharePointRepository>[0],"https://tenant.example",{} as ConstructorParameters<typeof SharePointRepository>[2]);
 const record=await repo.personalState();expect(record).toMatchObject({id:7,owner:1,version:'"3"',state});
 expect(fetch.mock.calls.some(c=>String(c[0]).includes("Author/Id eq 1"))).toBe(true);
 await repo.savePersonalState({...state,saved:[9]},record);
 const write=fetch.mock.calls.find(c=>c[2].method==="POST")!;
 expect(write[0]).toContain("BBPersonal')/items(7)");
 expect((write[2] as unknown as {headers:Record<string,string>}).headers["IF-MATCH"]).toBe('"3"');
 row.Author.Id=2;
 await expect(repo.personalState()).rejects.toThrow("403");
});
