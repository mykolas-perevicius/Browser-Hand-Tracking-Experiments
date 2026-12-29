// Ship a single document. Safari and Chromium restrict module imports from file: URLs.
import { build } from "esbuild";
import { readFile, writeFile } from "node:fs/promises";
const read = (path) => readFile(path, "utf8");
const { outputFiles } = await build({
  entryPoints: ["sketch.js"],
  bundle: true,
  write: false,
  target: "es2022",
  format: "iife",
  minify: true,
});
const css = await read("style.css");
const html = (await read("page.html"))
  .replace("<!-- STYLE -->", () => "<style>\n" + css + "\n</style>")
  .replace(
    "<!-- APP -->",
    () => "<script>\n" + outputFiles[0].text + "</script>",
  );
await writeFile(
  "index.html",
  html +
    "\n<!-- gifenc\n" +
    (await read("node_modules/gifenc/LICENSE.md")) +
    "-->\n",
);
