import { build } from "vite";
import { mkdir, writeFile } from "node:fs/promises";
const result = await build({
  root: "demo",
  build: {
    write: false,
    cssCodeSplit: false,
    rollupOptions: { output: { inlineDynamicImports: true } },
  },
});
const files = (Array.isArray(result) ? result[0] : result).output;
const js = files.find((x) => x.type === "chunk").code;
const css = files.find((x) => x.fileName.endsWith(".css")).source;
const template = files.find((x) => x.fileName === "index.html").source;
const html = template
  .replace(
    /<script type="module"[^>]*><\/script>/,
    () =>
      '<script type="module">' +
      js.replace(/<\/script/gi, "<\\/script") +
      "</script>",
  )
  .replace(/<link rel="stylesheet"[^>]*>/, () => "<style>" + css + "</style>");
if (html.includes('"/assets/') || !html.includes(js.slice(0, 64)))
  throw new Error("Unresolved demo asset");
await mkdir("release", { recursive: true });
await writeFile("release/SPFxBB-Demo.html", html);
