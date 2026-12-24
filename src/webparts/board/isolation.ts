export interface IsolationProbe{name:string;allowed:number;restricted:number}
export function isolationVerdict(authenticated:boolean,probes:IsolationProbe[]){
 const expected=["BBForums","BBTopics","BBPosts","BBReactions","BBControls","BBReports","BBFiles"];
 const failed=expected.filter(name=>{
  const p=probes.filter(x=>x.name===name);
  return p.length!==1||p[0].allowed!==200||(p[0].restricted!==403&&p[0].restricted!==404);
 });
 // A 401 alone cannot prove authorization boundaries: it may be a signed-out request.
 return {ok:authenticated&&failed.length===0,authenticated,failed};
}
