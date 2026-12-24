import * as React from "react";
import { createRoot } from "react-dom/client";
import { Board } from "../src/webparts/board/Board";
import { MockRepository } from "./MockRepository";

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
  <select
    style={{ width: "auto", fontSize: "12px", padding: "6px", margin: 0 }}
    aria-label={german ? "Demo-Rolle" : "Demo role"}
    value={role}
    onChange={(e) => change(e.target.value)}
  >
    <option value="member">MOCK · {german ? "Mitglied" : "Member"}</option>
    <option value="reader">MOCK · {german ? "Leser" : "Reader"}</option>
    <option value="admin">MOCK · Admin</option>
  </select>
);
createRoot(document.getElementById("root")!).render(
  <Board
    demo={picker}
    repo={new MockRepository(role === "reader", role === "admin")}
    german={german}
  />,
);
