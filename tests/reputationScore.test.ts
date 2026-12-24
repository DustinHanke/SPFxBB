// @vitest-environment jsdom
import "./dom";
import {afterEach,it,expect,vi} from "vitest";
import type {Snapshot} from "../src/webparts/board/activity";
import type {Signal} from "../src/webparts/board/model";
import {scoreReputation,rankScores,visibleSnapshot,buildReputation} from "../src/webparts/board/ReputationScore";
import {MockRepository} from "../demo/MockRepository";
import {article} from "../src/webparts/board/Knowledge";
import {reviewFingerprint} from "../src/webparts/board/KnowledgeReview";
import {webcrypto} from "node:crypto";
const entry=(id:number,parent:number,owner:number,author:string)=>({id,parent,owner,author,title:"Test",created:"2026-01-01"});
const s:Snapshot={partial:false,topics:[entry(1,1,1,"Alice"),entry(2,2,4,"Hidden")],posts:[entry(2,1,2,"Bob"),entry(3,1,3,"Chloe"),entry(4,2,4,"Hidden")]};
const signal=(id:number,user:number,target:string,value:string,topic=1):Signal=>({id,user,target,value,topic,version:"1"});
const target="helpful:1:"+"a".repeat(64),stale="helpful:1:"+"b".repeat(64);
afterEach(()=>{localStorage.clear();vi.restoreAllMocks();vi.unstubAllGlobals();});
it("derives points only from latest current eligible votes, reactions and accepted answers",()=>{
 const controls={partial:false,rows:[signal(1,9,"answer","2"),signal(2,9,"answer","3")]};
 const reactions={partial:false,rows:[
 signal(1,9,"posts:3","thanks"),signal(2,9,"posts:3","idea"), // newest is one point
 signal(3,3,"posts:3","thanks"), // self
 signal(4,8,"posts:3","like"), // zero
 signal(5,5,"posts:2","thanks"),signal(6,5,"posts:2",""), // withdrawn
 signal(7,8,target,"yes"),signal(8,3,target,"yes"), // one current, one self
 signal(9,8,stale,"yes"), // old article
 signal(10,8,"posts:3","thanks",2), // wrong parent
 signal(11,8,"posts:4","thanks",2) // inaccessible forum
 ]};
 const scores=scoreReputation(visibleSnapshot(s,[1]),controls,reactions,[{topic:1,target,owner:3}]);
 expect(scores).toEqual([{user:3,name:"Chloe",helpful:1,reactions:1,accepted:1,points:5}]);
});
it("excludes a topic author's own accepted reply and an admin accepting their own answer",()=>{
 const own={...s,posts:[entry(2,1,1,"Alice"),entry(3,1,3,"Chloe")]};
 expect(scoreReputation(own,{partial:false,rows:[signal(1,9,"answer","2")]},{partial:false,rows:[]},[])).toEqual([]);
 expect(scoreReputation(own,{partial:false,rows:[signal(1,3,"answer","3")]},{partial:false,rows:[]},[])).toEqual([]);
});
it("ranks ties equally and supports the helpful-only sort",()=>{
 const rows=[{user:1,name:"B",accepted:1,reactions:0,helpful:0,points:3},{user:2,name:"A",accepted:0,reactions:1,helpful:2,points:3}];
 expect(rankScores(rows).map(r=>[r.user,r.rank])).toEqual([[2,1],[1,1]]);
 expect(rankScores(rows,"helpful").map(r=>[r.user,r.rank])).toEqual([[2,1]]);
});
it("rereads an article before crediting its current SHA-256 revision and skips old votes",async()=>{
 const repo=new MockRepository();
 const topic=await repo.topic(14),source=await article(repo,topic);
 const cryptoDigest=webcrypto.subtle as unknown as SubtleCrypto;
 const fingerprint=await reviewFingerprint(source,cryptoDigest);
 vi.stubGlobal("crypto",webcrypto);
 await repo.signal(14,"helpful:14:"+fingerprint,"yes");
 await repo.signal(14,"helpful:14:"+"a".repeat(64),"yes");
 await repo.signal(14,"posts:2","thanks");
 const result=await buildReputation(repo,await repo.snapshot(),[1,2,3,4,5]);
 const alex=result.scores.find(r=>r.user===source.solution?.owner);
 expect(alex).toMatchObject({helpful:1,reactions:1,accepted:0,points:2});
 expect(result.verifiedArticles).toBe(1);expect(result.partial).toBe(false);
 vi.unstubAllGlobals();
});
it("marks observed ranking partial when source checks are capped",async()=>{
 const repo=new MockRepository();
 await repo.signal(14,"helpful:14:"+"a".repeat(64),"yes");
 const result=await buildReputation(repo,await repo.snapshot(),[3],0);
 expect(result.skippedArticles).toBe(1);expect(result.partial).toBe(true);
 expect(result.scores).toEqual([]);
});

it("extended mode includes older readable contribution targets not present in the default window",async()=>{
 const repo=new MockRepository(false,true);
 await repo.signal(12,"answer","1");
 const {buildExtendedReputation}=await import("../src/webparts/board/ReputationScore");
 const result=await buildExtendedReputation(repo,[1,2,3,4,5]);
 expect(result.extended).toBe(true);
 expect(result.partial).toBe(false);
 expect(result.scores.find(r=>r.name==="Mia Klein")).toMatchObject({accepted:1,points:3});
});
