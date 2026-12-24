// @vitest-environment jsdom
import {it,expect,afterEach} from "vitest";
import {mentionCandidates,localSignature,setSignature} from "../src/webparts/board/ComposeTools";
afterEach(()=>localStorage.clear());
it("lists recent visible contributors by numeric identity, without orphan replies",()=>{
 const a={id:1,parent:1,owner:1,author:"Same",created:"2026-01-01",title:""};
 const s={topics:[a,{...a,id:2,parent:2,owner:2}],posts:[{...a,id:3,parent:1,owner:3},{...a,id:4,parent:2,owner:4}],partial:false};
 expect(mentionCandidates(s,[1]).map(x=>x.id)).toEqual([1,3]);
});
it("stores explicitly saved local signatures scoped to user and site",()=>{
 expect(setSignature("site",1,"Hello")).toBe(true);
 expect(localSignature("site",1)).toBe("Hello");
 expect(localSignature("site",2)).toBe("");
 expect(localSignature("other",1)).toBe("");
 expect(setSignature("site",1,"")).toBe(true);
 expect(localSignature("site",1)).toBe("");
});
