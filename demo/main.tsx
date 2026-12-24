import * as React from "react";
import { createRoot } from "react-dom/client";
import { Board } from "../src/webparts/board/Board";
import { MockRepository } from "./MockRepository";
const params = new URLSearchParams(location.search);
createRoot(document.getElementById("root")!).render(
  <Board
    demo
    repo={new MockRepository(params.has("reader"), params.has("admin"))}
    german={(params.get("lang") || navigator.language).startsWith("de")}
  />,
);
