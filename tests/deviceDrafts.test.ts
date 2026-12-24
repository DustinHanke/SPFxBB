// @vitest-environment jsdom
import {it,expect,afterEach} from "vitest";
import {draftStorageKey,readDeviceDraft,writeDeviceDraft,clearDeviceDraft} from "../src/webparts/board/DeviceDrafts";
afterEach(()=>localStorage.clear());
it("scopes drafts to authenticated user, site, forum and topic and expires after seven days",()=>{
 const key=draftStorageKey("https://tenant.example/sites/a",1,3,14)!;
 const value={title:"Question",body:"Draft",requestId:"12345678-1234-1234-1234-123456789abc"};
 expect(writeDeviceDraft(key,value,localStorage,0)).toBe(true);
 expect(readDeviceDraft(key,localStorage,1000)).toEqual(value);
 expect(readDeviceDraft(draftStorageKey("https://tenant.example/sites/a",2,3,14)!,localStorage,1000)).toBeUndefined();
 expect(readDeviceDraft(draftStorageKey("https://tenant.example/sites/b",1,3,14)!,localStorage,1000)).toBeUndefined();
 expect(readDeviceDraft(key,localStorage,7*86400000)).toBeUndefined();
 expect(localStorage.getItem(key)).toBeNull();
});
it("invalid values and unavailable storage fail safely, and explicit clear deletes the draft",()=>{
 const key=draftStorageKey("site",1,1,0)!;
 expect(draftStorageKey("site",0,1,0)).toBeUndefined();
 expect(writeDeviceDraft(key,{title:"",body:"text",requestId:"bad"})).toBe(false);
 expect(writeDeviceDraft(key,{title:"",body:"text"})).toBe(true);
 expect(clearDeviceDraft(key)).toBe(true);
 expect(readDeviceDraft(key)).toBeUndefined();
});
