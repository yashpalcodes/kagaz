import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { deflateSync } from "node:zlib";

const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../public/icons");

type Rgb = [number, number, number];
const BRAND: Rgb = [15, 118, 110];
const WHITE: Rgb = [255, 255, 255];

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (const byte of buf) c = CRC_TABLE[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Buffer): Buffer {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const tag = Buffer.from(type, "ascii");
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([tag, data])));
  return Buffer.concat([length, tag, data, crc]);
}

const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));

/** Signed distance to an axis-aligned box. Negative inside. */
function box(u: number, v: number, cx: number, cy: number, hx: number, hy: number): number {
  const dx = Math.abs(u - cx) - hx;
  const dy = Math.abs(v - cy) - hy;
  return Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0);
}

/** Signed distance to a thick line segment. Negative inside. */
function segment(
  u: number,
  v: number,
  ax: number,
  ay: number,
  bx: number,
  by: number,
  half: number,
): number {
  const pax = u - ax;
  const pay = v - ay;
  const bax = bx - ax;
  const bay = by - ay;
  const h = clamp((pax * bax + pay * bay) / (bax * bax + bay * bay), 0, 1);
  return Math.hypot(pax - bax * h, pay - bay * h) - half;
}

/** The letter K, kept inside the central 60% so it survives maskable cropping. */
function glyph(u: number, v: number): number {
  return Math.min(
    box(u, v, 0.36, 0.5, 0.04, 0.22),
    segment(u, v, 0.4, 0.5, 0.66, 0.28, 0.045),
    segment(u, v, 0.4, 0.5, 0.66, 0.72, 0.045),
  );
}

function makePng(size: number): Buffer {
  const stride = size * 3 + 1;
  const raw = Buffer.alloc(stride * size);
  for (let y = 0; y < size; y++) {
    raw[y * stride] = 0;
    for (let x = 0; x < size; x++) {
      const cover = clamp(0.5 - glyph((x + 0.5) / size, (y + 0.5) / size) * size, 0, 1);
      for (let c = 0; c < 3; c++) {
        raw[y * stride + 1 + x * 3 + c] = Math.round(BRAND[c] + (WHITE[c] - BRAND[c]) * cover);
      }
    }
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header[8] = 8; // bit depth
  header[9] = 2; // RGB
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

mkdirSync(OUT, { recursive: true });
for (const [file, size] of [
  ["icon-192.png", 192],
  ["icon-512.png", 512],
  ["apple-touch-icon.png", 180],
] as const) {
  writeFileSync(path.join(OUT, file), makePng(size));
  console.log(`wrote public/icons/${file}`);
}
