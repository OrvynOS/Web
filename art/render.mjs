// Draw Orvyn Arena's pictures into public/arena. Every one is drawn by the code in this folder:
// no image models, no stock art.
//
//   node art/render.mjs                 everything
//   node art/render.mjs cast tcg/patch  only what starts with these names
//   OUT=somewhere node art/render.mjs   draw somewhere else (to look before shipping)
//
// Needs Edge or Chrome (set BROWSER to use another). The pictures are the same on every run.
import { spawn } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import { stripTypeScriptTypes } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const WEB = path.resolve(HERE, "..");
const OUT = process.env.OUT || path.join(WEB, "public/arena");
const want = process.argv.slice(2);

const browser = [
  process.env.BROWSER,
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
].find((p) => p && fs.existsSync(p));
if (!browser) throw new Error("No Edge or Chrome found. Set BROWSER.");

const TYPES = { ".js": "text/javascript", ".mjs": "text/javascript", ".wasm": "application/wasm", ".json": "application/json" };
const PAGE = `<!doctype html><title>Inklight</title><script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js","three/":"/node_modules/three/"}}</script>`;
const server = http.createServer((req, res) => {
  const url = decodeURIComponent(new URL(req.url, "http://x").pathname);
  if (url === "/") return res.writeHead(200, { "content-type": "text/html" }).end(PAGE);
  const file = path.join(WEB, url);
  if (!file.startsWith(WEB + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) return res.writeHead(404).end();
  // the cars are the game's own code
  if (file.endsWith(".ts")) return res.writeHead(200, { "content-type": "text/javascript" }).end(stripTypeScriptTypes(fs.readFileSync(file, "utf8"), { mode: "transform" }));
  res.writeHead(200, { "content-type": TYPES[path.extname(file)] ?? "application/octet-stream" }).end(fs.readFileSync(file));
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const origin = `http://127.0.0.1:${server.address().port}`;

const profile = fs.mkdtempSync(path.join(tmpdir(), "inklight-"));
const proc = spawn(browser, ["--headless=new", "--remote-debugging-port=0", `--user-data-dir=${profile}`, "--enable-unsafe-swiftshader", origin], { stdio: ["ignore", "ignore", "pipe"] });
let ok = true;
try {
  const port = await new Promise((resolve, reject) => {
    let text = "";
    proc.stderr.on("data", (d) => {
      text += d;
      const m = /DevTools listening on ws:\/\/[^:]+:(\d+)/.exec(text);
      if (m) resolve(m[1]);
    });
    proc.on("exit", () => reject(new Error("The browser closed: " + text.slice(-400))));
  });
  let page;
  while (!page) {
    page = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === "page" && t.url.startsWith(origin));
    if (!page) await new Promise((r) => setTimeout(r, 100));
  }
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((r) => ws.addEventListener("open", r));
  const waiting = new Map();
  let id = 0;
  ws.addEventListener("message", (e) => {
    const m = JSON.parse(e.data);
    waiting.get(m.id)?.(m);
    waiting.delete(m.id);
  });
  const run = async (expression) => {
    const m = await new Promise((r) => {
      waiting.set(++id, r);
      ws.send(JSON.stringify({ id, method: "Runtime.evaluate", params: { expression, awaitPromise: true, returnByValue: true } }));
    });
    const bad = m.result?.exceptionDetails;
    if (bad) throw new Error(bad.exception?.description ?? bad.text);
    return m.result.result.value;
  };
  while (!(await run(`location.href.startsWith("http") && document.readyState === "complete"`))) await new Promise((r) => setTimeout(r, 50));
  const all = await run(`import("/art/pictures.js").then((m) => Object.keys(m.PICTURES))`);
  for (const name of all.filter((n) => !want.length || want.some((w) => n.startsWith(w)))) {
    const start = Date.now();
    try {
      const data = await run(`import("/art/pictures.js").then((m) => m.draw(${JSON.stringify(name)}))`);
      const bytes = Buffer.from(data.split(",")[1], "base64");
      const file = path.join(OUT, `${name}.webp`);
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, bytes);
      console.log(`${name}  ${(bytes.length / 1024).toFixed(0)} KB  ${((Date.now() - start) / 1000).toFixed(1)}s`);
    } catch (e) {
      ok = false;
      console.error(`${name}: ${e.message}`);
    }
  }
  ws.close();
} finally {
  proc.removeAllListeners("exit");
  proc.kill();
  server.close();
}
process.exit(ok ? 0 : 1);
