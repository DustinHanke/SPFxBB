import {it,expect} from "vitest";
import {contributionBadges} from "../src/webparts/board/Reputation";
const topic={id:1,parent:1,title:"[Guide] Guide",author:"X",owner:1,created:"2026-01-01"};
const reply={...topic,id:2,parent:1,owner:2,title:""};
const s={topics:[topic],posts:[reply,{...reply,id:3,owner:1},{...reply,id:4,parent:99,owner:3}],partial:false};
const control={id:1,topic:1,user:1,target:"answer",value:"2",version:"1"};
it("counts verified parent-matched observed accepted answers and guide authors",()=>{
 const r=contributionBadges(s,{partial:false,rows:[control]});
 expect(r.get(2)).toMatchObject({accepted:1,replies:1});
 expect(r.get(1)).toMatchObject({accepted:0,guides:1});
 expect(r.has(3)).toBe(false);
});
it("excludes self-selected or stale answers and refuses unknown controls",()=>{
 expect(contributionBadges(s,{partial:false,rows:[control,{...control,id:2,value:"3"}]}).get(1)?.accepted).toBe(0);
 expect(contributionBadges(s,{partial:false,rows:[control,{...control,id:2,value:"4"}]}).get(2)?.accepted).toBe(0);
 expect(contributionBadges(s,{partial:true,rows:[control]}).get(2)?.accepted).toBeUndefined();
});
