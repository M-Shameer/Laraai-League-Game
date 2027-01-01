// Turns a real sky (.hdr) into the small light file (.env) that lights the fighters. The
// work is done by the game's own 3D library, in the browser on this computer.
import { spawn } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { build } from "vite";

const PAGE = `
import { Engine } from "@babylonjs/core/Engines/engine";
import { Scene } from "@babylonjs/core/scene";
import { HDRCubeTexture } from "@babylonjs/core/Materials/Textures/hdrCubeTexture";
import { CreateEnvTextureAsync } from "@babylonjs/core/Misc/environmentTextureTools";
import "@babylonjs/core/Materials/standardMaterial";
const run = async () => {
  const scene = new Scene(new Engine(document.createElement("canvas"), false));
  const sky = new HDRCubeTexture("/sky", scene, 256, false, true, false, true);
  while (!sky.isReady()) await new Promise((go) => setTimeout(go, 50));
  await new Promise((go) => setTimeout(go, 500));
  const file = await CreateEnvTextureAsync(sky, { imageType: "image/webp", imageQuality: 0.9, disableIrradianceTexture: true });
  const { x, y, z } = sky.sphericalPolynomial, bright = (c) => c.x + c.y + c.z;
  await fetch("/done?way=" + [bright(x), bright(y), bright(z)].join(), { method: "POST", body: file });
};
run().catch((error) => fetch("/failed", { method: "POST", body: String(error) }));`;

// Gives the finished file and the direction that most of the light comes from.
export async function makeSkylight(hdr, chrome = process.env.CHROME ?? "C:/Program Files/Google/Chrome/Application/chrome.exe") {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), "skylight-")), root = path.join(import.meta.dirname, "../.."), entry = path.join(folder, "page.js");
  fs.writeFileSync(entry, PAGE);
  let browser, server;
  try {
    await build({ root, configFile: false, logLevel: "error", publicDir: false, resolve: { alias: { "@babylonjs/core": path.join(root, "node_modules/@babylonjs/core") } }, build: { outDir: path.join(folder, "out"), chunkSizeWarningLimit: 9000, rollupOptions: { input: entry, output: { entryFileNames: "page.js", inlineDynamicImports: true } } } });
    const script = fs.readFileSync(path.join(folder, "out/page.js"));
    return await new Promise((done, failed) => {
      server = http.createServer((ask, answer) => {
        if (ask.method === "POST") {
          const parts = []; ask.on("data", (d) => parts.push(d));
          ask.on("end", () => { answer.end(); const body = Buffer.concat(parts); if (ask.url.startsWith("/done")) done({ file: body, way: ask.url.split("=")[1].split(",").map(Number) }); else failed(new Error(body.toString())); });
        } else if (ask.url === "/sky") answer.end(fs.readFileSync(hdr));
        else if (ask.url === "/page.js") { answer.setHeader("content-type", "text/javascript"); answer.end(script); }
        else { answer.setHeader("content-type", "text/html"); answer.end('<script type="module" src="/page.js"></script>'); }
      }).listen(0, "127.0.0.1", () => {
        browser = spawn(chrome, ["--headless=new", "--no-first-run", "--remote-debugging-port=0", `--user-data-dir=${path.join(folder, "profile")}`, `http://127.0.0.1:${server.address().port}/`]);
        setTimeout(() => failed(new Error("The browser gave no answer.")), 90000).unref();
      });
    });
  } finally {
    browser?.kill(); server?.close(); await new Promise((go) => setTimeout(go, 400));
    try { fs.rmSync(folder, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch { /* the system clears its temp folder itself */ }
  }
}
