import {it,expect} from "vitest";
import {relatedIds} from "../src/webparts/board/RelatedArticles";
import {validSignal} from "../src/webparts/board/model";
const row={id:1,topic:14,target:"related",value:"1,2",version:"1",user:1};
it("uses the last owner-curated set and refuses partial, duplicate and self links",()=>{
 expect(relatedIds({partial:false,rows:[row]},14)).toEqual([1,2]);
 expect(relatedIds({partial:false,rows:[row,{...row,id:2,value:"0"}]},14)).toEqual([]);
 expect(relatedIds({partial:true,rows:[row]},14)).toBeUndefined();
 expect(relatedIds({partial:false,rows:[{...row,value:"14"}]},14)).toBeUndefined();
 expect(()=>validSignal(true,"related","1,2")).not.toThrow();
 expect(()=>validSignal(true,"related","1,1")).toThrow();
 expect(()=>validSignal(false,"related","1")).toThrow();
});
