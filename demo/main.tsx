import { Select } from "@fluentui/react-components";
import * as React from "react";
import { createRoot } from "react-dom/client";
import { Board } from "../src/webparts/board/Board";
import { MockRepository } from "./MockRepository";
import { Highlights } from "../src/webparts/highlights/Highlights";

const params = new URLSearchParams(location.search);
const german = (params.get("lang") || navigator.language).startsWith("de");
document.documentElement.lang = german ? "de" : "en";
const role = params.has("reader")
  ? "reader"
  : params.has("admin")
    ? "admin"
    : "member";
function change(next: string): void {
  const url = new URL(location.href);
  url.searchParams.delete("admin");
  url.searchParams.delete("reader");
  if (next !== "member") url.searchParams.set(next, "1");
  if (url.hash === "#bb/setup" || url.hash === "#bb/diagnostics")
    url.hash = "#bb";
  location.assign(url.href);
}
const picker = (
  <Select
    size="small"
    aria-label={german ? "Demo-Rolle" : "Demo role"}
    value={role}
    onChange={(e) => change(e.target.value)}
  >
    <option value="member">MOCK · {german ? "Mitglied" : "Member"}</option>
    <option value="reader">MOCK · {german ? "Leser" : "Reader"}</option>
    <option value="admin">MOCK · Admin</option>
  </Select>
);
const repo = new MockRepository(role === "reader", role === "admin");
createRoot(document.getElementById("root")!).render(
  <>
    {params.has("highlights") && <div style={{display:"grid", gap:16, gridTemplateColumns:"repeat(auto-fit, minmax(240px, 1fr))", padding:16}}>
      {["latest", "active", "questions", "knowledge"].map(mode => <Highlights key={mode} repo={repo} web="" page="" mode={mode}
        count={3} german={german} demo dark={window.matchMedia("(prefers-color-scheme: dark)").matches} />)}
    </div>}
    <Board demo={picker} repo={repo} german={german} />
  </>,
);
