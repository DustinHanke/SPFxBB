import {it,expect} from "vitest";
import {isolationVerdict} from "../src/webparts/board/isolation";
const probes=["BBForums","BBTopics","BBPosts","BBReactions","BBControls","BBReports","BBFiles"].map(name=>({name,allowed:200,restricted:403}));
it("requires a verified account and both allowed and denied access for every shared-audience list",()=>{
 expect(isolationVerdict(true,probes).ok).toBe(true);
 expect(isolationVerdict(false,probes).ok).toBe(false);
 expect(isolationVerdict(true,probes.slice(1)).ok).toBe(false);
 expect(isolationVerdict(true,probes.map(p=>p.name==="BBPosts"?{...p,restricted:200}:p)).failed).toEqual(["BBPosts"]);
 expect(isolationVerdict(true,probes.map(p=>p.name==="BBFiles"?{...p,restricted:401}:p)).ok).toBe(false);
});
