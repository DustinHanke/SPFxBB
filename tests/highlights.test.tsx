// @vitest-environment jsdom
import "./dom";
import * as React from "react";
import { render, screen, within, cleanup, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { boardPage, highlights, countOf } from "../src/webparts/highlights/highlightModel";
import { Highlights } from "../src/webparts/highlights/Highlights";
import { MockRepository } from "../demo/MockRepository";
import type { Snapshot } from "../src/webparts/board/activity";
import type { SignalPage } from "../src/webparts/board/model";
afterEach(() => { cleanup(); localStorage.clear(); vi.restoreAllMocks(); });
const web = "https://tenant.example/sites/a";
const page = "/sites/a/SitePages/Forum.aspx";
const make = (id: number, parent: number, title: string, created: string) => ({ id, parent, title, created, author:"Test", owner:1 });
const snapshot: Snapshot = {
  topics:[make(1,1,"[Q] Open", "2026-01-01"),make(2,1,"[Q] Solved","2026-01-02"),make(3,2,"Hidden forum","2026-01-03"),make(4,1,"Discussion","2026-01-04")],
  posts:[make(8,1,"Reply","2026-01-05"),make(9,2,"Reply","2026-01-03"),make(10,2,"Reply","2026-01-04"),make(11,99,"Orphan","2026-01-06")],
  partial:false
};
const forums = [{id:1,title:"Accessible",category:"",description:""}];
const controls: SignalPage = {rows:[{id:1,topic:2,user:3,target:"answer",value:"9",version:"1"}],partial:false};
it("allows only configured same-web Site Pages links",()=>{
  expect(boardPage(page,web)).toBe(web+"/SitePages/Forum.aspx");
  expect(boardPage(web+"/SitePages/Forum.aspx",web)).toBe(web+"/SitePages/Forum.aspx");
  expect(boardPage("/sites/a/SitePages/Team%20Forum.aspx",web)).toBe(web+"/SitePages/Team%20Forum.aspx");
  for (const bad of ["","javascript:alert(1)","//tenant.example/sites/a/SitePages/Forum.aspx","https://evil.example/sites/a/SitePages/Forum.aspx","/sites/ab/SitePages/Forum.aspx",page+"?token=x",page+"#bb","/sites/a/sub/SitePages/Forum.aspx","/sites/a/SitePages/%2FForum.aspx","/sites/a/../b/SitePages/Forum.aspx","/sites/a/SitePages/Forum.txt","https://x@tenant.example/sites/a/SitePages/Forum.aspx"])
    expect(boardPage(bad,web)).toBeUndefined();
});
it("ranks by last activity and excludes missing forums and orphan replies",()=>{
  expect(highlights(snapshot,forums,"latest",20).rows.map(r=>r.topic.id)).toEqual([1,4,2]);
});
it("ranks by reply count for most discussed; clamps configuration",()=>{
  expect(highlights(snapshot,forums,"active",1).rows.map(r=>r.topic.id)).toEqual([2]);
  expect(countOf(500)).toBe(20); expect(countOf(NaN)).toBe(5);
});
it("only lists explicitly typed questions without an accepted answer",()=>{
  expect(highlights(snapshot,forums,"questions",5,controls).rows.map(r=>r.topic.id)).toEqual([1]);
});
it("does not claim unanswered status from truncated controls",()=>{
  const result = highlights(snapshot,forums,"questions",5,{...controls,partial:true});
  expect(result.statusUnknown).toBe(true); expect(result.rows).toEqual([]);
  expect(highlights({...snapshot,partial:true},forums,"latest",5).partial).toBe(true);
});
it("does not fetch data until configured",async()=>{
  const repo = new MockRepository(); const open=vi.spyOn(repo,"open");
  render(<Highlights repo={repo} web={web} page="" mode="latest" count={5} german={false}/>);
  expect(screen.getByText(/Configure the forum/)).toBeTruthy(); expect(open).not.toHaveBeenCalled();
});
it("shows same-web deep links with no direct writes as a reader",async()=>{
  const repo=new MockRepository(true);
  render(<Highlights repo={repo} web={web} page={page} mode="latest" count={3} german={false}/>);
  const region = screen.getByRole("region",{name:"Latest discussions"});
  await waitFor(()=>expect(within(region).getAllByRole("link").length).toBeGreaterThan(1));
  expect(within(region).getByRole("link",{name:"Open forum"}).getAttribute("href")).toBe(web+"/SitePages/Forum.aspx#bb");
  expect(within(region).getAllByRole("link").some(x=>/^https:\/\/tenant\.example\/sites\/a\/SitePages\/Forum\.aspx#bb\/\d+\/\d+$/.test(x.getAttribute("href")||""))).toBe(true);
});
it("shows guides and solution candidates scoped to visible forums",()=>{
 expect(highlights(snapshot,forums,"knowledge",5,controls).rows.map(r=>r.topic.id)).toEqual([2]);
 expect(highlights(snapshot,forums,"knowledge",5,controls,99).rows).toEqual([]);
});
it("excludes known archived topics from every highlights mode",()=>{
 const archived={...controls,rows:[...controls.rows,{id:5,topic:2,user:3,target:"archive",value:"1",version:"1"}]};
 expect(highlights(snapshot,forums,"active",20,archived).rows.some(x=>x.topic.id===2)).toBe(false);
 expect(highlights(snapshot,forums,"knowledge",20,archived).rows).toEqual([]);
});
