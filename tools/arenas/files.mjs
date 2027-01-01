// Writes pictures: PNG here, WebP with the help of the browser on this computer.
import zlib from "node:zlib";
import { toWebp } from "../characters/picture.mjs";

// bytes: channels numbers from 0 to 255 for each pixel; 3 = colour, 1 = grey.
export function png({ width, height, bytes }) {
  const channels = bytes.length / (width * height), raw = Buffer.alloc((width * channels + 1) * height);
  for (let y = 0; y < height; y++) raw.set(bytes.subarray(y * width * channels, (y + 1) * width * channels), y * (width * channels + 1) + 1);
  const chunk = (type, body) => { const out = Buffer.alloc(12 + body.length); out.writeUInt32BE(body.length, 0); out.write(type, 4, "latin1"); body.copy(out, 8); out.writeUInt32BE(zlib.crc32(out.subarray(4, 8 + body.length)), 8 + body.length); return out; };
  const head = Buffer.alloc(13); head.writeUInt32BE(width, 0); head.writeUInt32BE(height, 4); head[8] = 8; head[9] = channels === 1 ? 0 : 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", head), chunk("IDAT", zlib.deflateSync(raw, { level: 2 })), chunk("IEND", Buffer.alloc(0))]);
}

export async function webp(list) { return toWebp(list.map(({ quality, ...picture }) => ({ png: png(picture), quality }))); }
