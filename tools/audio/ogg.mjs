// Packs sound into Ogg Opus, which every current browser plays. Chrome does the encoding.
import { spawn } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";

const PRE_SKIP = 312; // samples the encoder needs to get going; players leave them out

function checksum(page) {
  let sum = 0;
  for (const byte of page) { sum ^= byte << 24; for (let k = 0; k < 8; k++) sum = sum & 0x80000000 ? (sum << 1) ^ 0x04c11db7 : sum << 1; }
  return sum >>> 0;
}
function makePage(packets, position, serial, number, flags) {
  const sizes = packets.flatMap((p) => [...Array(Math.floor(p.length / 255)).fill(255), p.length % 255]);
  const head = Buffer.alloc(27 + sizes.length);
  head.write("OggS"); head[5] = flags; head.writeBigInt64LE(BigInt(position), 6); head.writeUInt32LE(serial, 14); head.writeUInt32LE(number, 18); head[26] = sizes.length; head.set(sizes, 27);
  const page = Buffer.concat([head, ...packets]); page.writeUInt32LE(checksum(page), 22);
  return page;
}
function pack(packets, samples) {
  const head = Buffer.alloc(19); head.write("OpusHead"); head[8] = 1; head[9] = 2; head.writeUInt16LE(PRE_SKIP, 10); head.writeUInt32LE(48000, 12);
  const tags = Buffer.concat([Buffer.from("OpusTags"), Buffer.from([4, 0, 0, 0]), Buffer.from("game"), Buffer.alloc(4)]);
  const pages = [makePage([head], 0, 1, 0, 2), makePage([tags], 0, 1, 1, 0)];
  for (let i = 0; i < packets.length; i += 40) { const last = i + 40 >= packets.length, end = Math.min(packets.length, i + 40); pages.push(makePage(packets.slice(i, end), last ? samples + PRE_SKIP : end * 960, 1, pages.length, last ? 4 : 0)); }
  return Buffer.concat(pages);
}

// tracks: [{ left, right, bitrate }] with 48000 samples per second. Returns one Buffer for each.
export async function toOgg(tracks, chrome = process.env.CHROME ?? "C:/Program Files/Google/Chrome/Application/chrome.exe") {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), "ogg-")), answers = []; let done;
  const finished = new Promise((r) => (done = r));
  const script = `(async()=>{for(let n=0;n<${tracks.length};n++){const d=new Float32Array(await(await fetch('/in'+n)).arrayBuffer());const len=d.length/2;const out=[];const e=new AudioEncoder({output:c=>{const b=new Uint8Array(c.byteLength);c.copyTo(b);out.push(b)},error:x=>fetch('/fail',{method:'POST',body:String(x)})});e.configure({codec:'opus',sampleRate:48000,numberOfChannels:2,bitrate:+(await(await fetch('/rate'+n)).text())});const pad=Math.ceil((len+960)/960)*960;for(let i=0;i<pad;i+=48000){const m=Math.min(48000,pad-i),b=new Float32Array(m*2);for(let k=0;k<m&&i+k<len;k++){b[k]=d[i+k];b[m+k]=d[len+i+k]}e.encode(new AudioData({format:'f32-planar',sampleRate:48000,numberOfFrames:m,numberOfChannels:2,timestamp:i/48000*1e6,data:b}))}await e.flush();const sizes=new Uint32Array(out.map(x=>x.length));await fetch('/out'+n,{method:'POST',body:new Blob([new Uint32Array([out.length]),sizes,...out])})}fetch('/end',{method:'POST'})})()`;
  const server = http.createServer((ask, answer) => {
    const n = Number(ask.url.match(/\d+$/)?.[0]);
    if (ask.url.startsWith("/in")) { const { left, right } = tracks[n]; answer.end(Buffer.concat([Buffer.from(left.buffer), Buffer.from(right.buffer)])); }
    else if (ask.url.startsWith("/rate")) answer.end(String(tracks[n].bitrate ?? 96000));
    else if (ask.method === "POST") {
      const parts = []; ask.on("data", (d) => parts.push(d)); ask.on("end", () => {
        const body = Buffer.concat(parts); answer.end();
        if (ask.url === "/end") return done(); if (ask.url === "/fail") return done(new Error(String(body)));
        const count = body.readUInt32LE(0), packets = []; let at = 4 + count * 4;
        for (let i = 0; i < count; i++) { const size = body.readUInt32LE(4 + i * 4); packets.push(body.subarray(at, at + size)); at += size; }
        answers[n] = pack(packets, tracks[n].left.length);
      });
    } else answer.setHeader("Content-Type", "text/html").end(`<script>${script}</script>`);
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const browser = spawn(chrome, ["--headless=new", "--no-first-run", "--disable-gpu", `--user-data-dir=${profile}`, `--remote-debugging-port=0`, `http://127.0.0.1:${server.address().port}/`], { stdio: "ignore" });
  const timer = setTimeout(() => done(new Error("Chrome did not answer")), 60000);
  const error = await finished;
  clearTimeout(timer); browser.kill(); server.closeAllConnections(); server.close();
  await new Promise((r) => setTimeout(r, 300));
  try { fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch { /* the system clears its temp folder itself */ }
  if (error) throw error;
  return answers;
}
