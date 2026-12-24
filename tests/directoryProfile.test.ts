import {it,expect,vi} from "vitest";
import {normalizeProperty,sameTenantPhoto} from "../src/webparts/board/DirectoryProfile";
import {SharePointRepository} from "../src/webparts/board/SharePointRepository";
it("accepts only HTTPS same-tenant photo endpoints and plain bounded profile properties",()=>{
 const site="https://tenant.sharepoint.com/sites/pilot";
 expect(sameTenantPhoto("https://tenant-my.sharepoint.com/User Photos/photo.jpg",site)).toContain("tenant-my.sharepoint.com");
 expect(sameTenantPhoto("https://outside.example/photo.jpg",site)).toBeUndefined();
 expect(sameTenantPhoto("javascript:alert(1)",site)).toBeUndefined();
 expect(sameTenantPhoto("https://user@tenant.sharepoint.com/photo.jpg",site)).toBeUndefined();
 expect(normalizeProperty(" Service ")).toBe("Service");
 expect(normalizeProperty("bad\nvalue")).toBeUndefined();
});
it("requests only three profile properties with the current site user identity",async()=>{
 const fetch=vi.fn().mockImplementation(async(url:string)=>{
   const value=url.includes("siteusers")?{Id:4,LoginName:"i:0#.f|membership|sample@example.com"}:
    {value:url.includes("Department")?"Service":url.includes("propertyName='Title'")?"Engineer":"https://external.example/photo"};
   return {ok:true,status:200,headers:new Headers(),json:async()=>value};
 });
 const repo=new SharePointRepository({fetch} as unknown as ConstructorParameters<typeof SharePointRepository>[0],"https://tenant.sharepoint.com/sites/a",{} as ConstructorParameters<typeof SharePointRepository>[2]);
 expect(await repo.directoryProfile(4)).toMatchObject({department:"Service",position:"Engineer",photo:undefined});
 expect(fetch).toHaveBeenCalledTimes(4);
 expect(fetch.mock.calls.slice(1).every(c=>String(c[0]).includes("/_api/SP.UserProfiles.PeopleManager/GetUserProfilePropertyFor"))).toBe(true);
 expect(fetch.mock.calls[1][0]).toContain("sample%40example.com");
});
