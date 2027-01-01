// Pictures as plain arrays: { width, height, data } with red, green and blue from 0 to 1.
// PNG files are read here; for WebP the browser on this computer does the work.
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import zlib from "node:zlib";

export function makePicture(width, height, color = [0, 0, 0]) {
  const data = new Float32Array(width * height * 3);
  for (let i = 0; i < data.length; i++) data[i] = color[i % 3];
  return { width, height, data };
}

export function readPng(file) {
  const bytes = fs.readFileSync(file);
  let at = 8, header, palette;
  const chunks = [];
  while (at < bytes.length) {
    const size = bytes.readUInt32BE(at), type = bytes.toString("latin1", at + 4, at + 8), body = bytes.subarray(at + 8, at + 8 + size);
    if (type === "IHDR") header = { width: body.readUInt32BE(0), height: body.readUInt32BE(4), depth: body[8], kind: body[9], woven: body[12] };
    if (type === "PLTE") palette = body;
    if (type === "IDAT") chunks.push(body);
    at += size + 12;
  }
  const { width, height, depth, kind, woven } = header;
  if (depth !== 8 || woven) throw new Error(`Can't read this kind of PNG: ${file}`);
  const channels = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }[kind], line = width * channels;
  const raw = zlib.inflateSync(Buffer.concat(chunks)), out = new Uint8Array(line * height);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (line + 1)], from = y * (line + 1) + 1, to = y * line;
    for (let x = 0; x < line; x++) {
      const a = x >= channels ? out[to + x - channels] : 0, b = y ? out[to + x - line] : 0, c = x >= channels && y ? out[to + x - line - channels] : 0;
      let guess = 0;
      if (filter === 1) guess = a; else if (filter === 2) guess = b; else if (filter === 3) guess = (a + b) >> 1;
      else if (filter === 4) { const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c); guess = pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
      out[to + x] = raw[from + x] + guess;
    }
  }
  const picture = makePicture(width, height);
  for (let i = 0; i < width * height; i++) for (let k = 0; k < 3; k++) {
    picture.data[i * 3 + k] = (kind === 3 ? palette[out[i] * 3 + k] : channels < 3 ? out[i * channels] : out[i * channels + k]) / 255;
  }
  return picture;
}

export function encodePng({ width, height, data }) {
  const raw = Buffer.alloc((width * 3 + 1) * height);
  for (let y = 0; y < height; y++) for (let x = 0; x < width * 3; x++) raw[y * (width * 3 + 1) + 1 + x] = Math.max(0, Math.min(255, Math.round(data[y * width * 3 + x] * 255)));
  const chunk = (type, body) => {
    const out = Buffer.alloc(12 + body.length);
    out.writeUInt32BE(body.length, 0); out.write(type, 4, "latin1"); body.copy(out, 8);
    out.writeUInt32BE(zlib.crc32(out.subarray(4, 8 + body.length)), 8 + body.length);
    return out;
  };
  const head = Buffer.alloc(13);
  head.writeUInt32BE(width, 0); head.writeUInt32BE(height, 4); head[8] = 8; head[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", head), chunk("IDAT", zlib.deflateSync(raw, { level: 3 })), chunk("IEND", Buffer.alloc(0))]);
}

// The colour at a place in 0..1, mixed from the four nearest pixels.
export function sample({ width, height, data }, u, v) {
  const x = Math.max(0, Math.min(width - 1.001, u * width - 0.5)), y = Math.max(0, Math.min(height - 1.001, v * height - 0.5));
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, i = (yi * width + xi) * 3, j = i + width * 3, out = [0, 0, 0];
  for (let k = 0; k < 3; k++) out[k] = (data[i + k] * (1 - fx) + data[i + 3 + k] * fx) * (1 - fy) + (data[j + k] * (1 - fx) + data[j + 3 + k] * fx) * fy;
  return out;
}

// Soft copy of one channel (a Float32Array), by averaging three times.
export function blur(channel, width, height, radius) {
  let from = channel, to = new Float32Array(channel.length);
  const pass = (count, length, step, jump) => {
    for (let line = 0; line < count; line++) {
      let sum = 0;
      const at = (i) => line * jump + Math.max(0, Math.min(length - 1, i)) * step;
      for (let i = -radius; i <= radius; i++) sum += from[at(i)];
      for (let i = 0; i < length; i++) { to[at(i)] = sum / (radius * 2 + 1); sum += from[at(i + radius + 1)] - from[at(i - radius)]; }
    }
    [from, to] = [to, from === channel ? new Float32Array(channel.length) : from];
  };
  for (let i = 0; i < 3; i++) { pass(height, width, 1, width); pass(width, height, width, 1); }
  return from;
}

// The same picture at half the size.
export function halve({ width, height, data }) {
  const out = makePicture(width >> 1, height >> 1), w = out.width;
  for (let y = 0; y < out.height; y++) for (let x = 0; x < w; x++) for (let k = 0; k < 3; k++) { const i = (y * 2 * width + x * 2) * 3 + k; out.data[(y * w + x) * 3 + k] = (data[i] + data[i + 3] + data[i + width * 3] + data[i + width * 3 + 3]) / 4; }
  return out;
}

// Turns heights (in pixels) into the colours of a normal map (OpenGL style: green is up).
export function toBumps(heights, width, height, strength) {
  const out = makePicture(width, height), at = (x, y) => heights[Math.max(0, Math.min(height - 1, y)) * width + Math.max(0, Math.min(width - 1, x))];
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const nx = (at(x - 1, y) - at(x + 1, y)) * strength, ny = (at(x, y + 1) - at(x, y - 1)) * strength, l = Math.hypot(nx, ny, 1), i = (y * width + x) * 3;
    out.data[i] = 0.5 + (0.5 * nx) / l; out.data[i + 1] = 0.5 + (0.5 * ny) / l; out.data[i + 2] = 0.5 + 0.5 / l;
  }
  return out;
}

// Lets Chrome turn pictures into small WebP files: [{ picture, quality }] to [Buffer].
export async function toWebp(list, chrome = process.env.CHROME ?? "C:/Program Files/Google/Chrome/Application/chrome.exe") {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), "webp-"));
  const browser = spawn(chrome, ["--headless=new", "--remote-debugging-port=0", "--no-first-run", "--disable-gpu", `--user-data-dir=${profile}`, "about:blank"]);
  try {
    const address = await new Promise((done) => { let text = ""; browser.stderr.on("data", (d) => { text += d; const found = text.match(/ws:\S+/); if (found) done(found[0]); }); });
    const port = new URL(address).port;
    let page;
    for (let i = 0; i < 50 && !page; i++) { page = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === "page"); if (!page) await new Promise((r) => setTimeout(r, 100)); }
    const socket = new WebSocket(page.webSocketDebuggerUrl);
    await new Promise((r) => (socket.onopen = r));
    const out = [];
    for (const [id, { picture, png, quality }] of list.entries()) { // a picture, or one that is a PNG already
      const source = `data:image/png;base64,${(png ?? encodePng(picture)).toString("base64")}`;
      const expression = `(async()=>{const i=new Image();i.src=${JSON.stringify(source)};await i.decode();const c=new OffscreenCanvas(i.width,i.height);c.getContext("2d",{colorSpace:"srgb"}).drawImage(i,0,0);const b=new Uint8Array(await(await c.convertToBlob({type:"image/webp",quality:${quality}})).arrayBuffer());let s="";for(let k=0;k<b.length;k+=32768)s+=String.fromCharCode(...b.subarray(k,k+32768));return btoa(s)})()`;
      const answer = await new Promise((r) => { socket.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id === id + 1) r(d); }; socket.send(JSON.stringify({ id: id + 1, method: "Runtime.evaluate", params: { expression, awaitPromise: true, returnByValue: true } })); });
      if (!answer.result?.result?.value) throw new Error(`WebP failed: ${JSON.stringify(answer).slice(0, 300)}`);
      out.push(Buffer.from(answer.result.result.value, "base64"));
    }
    return out;
  } finally {
    browser.kill();
    await new Promise((r) => setTimeout(r, 300));
    try { fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch { /* the system clears its temp folder itself */ }
  }
}
