// Draws the iStreamPad icons (PWA + tray) as PNG with no dependencies.
// Mark: a 2x2 grid of rounded keys, the top-left one red (the "live" key).
// Run: node scripts/make-icons.mjs
import { mkdirSync, writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc = (buf) => {
  let c = 0xffffffff;
  for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
const chunk = (type, data) => {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const c = Buffer.alloc(4);
  c.writeUInt32BE(crc(td));
  return Buffer.concat([len, td, c]);
};
function png(size, rgba) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) rgba.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4);
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

/** Coverage (0..1) of a rounded rect at pixel (x, y), 4x4 supersampled. */
function rrect(x, y, rx, ry, w, h, r) {
  let hit = 0;
  for (let sy = 0; sy < 4; sy++)
    for (let sx = 0; sx < 4; sx++) {
      const px = x + (sx + 0.5) / 4;
      const py = y + (sy + 0.5) / 4;
      const qx = Math.max(Math.abs(px - (rx + w / 2)) - (w / 2 - r), 0);
      const qy = Math.max(Math.abs(py - (ry + h / 2)) - (h / 2 - r), 0);
      if (qx * qx + qy * qy <= r * r) hit++;
    }
  return hit / 16;
}

function draw(size, { bg, keys, live, pad = 0.0, maskable = false }) {
  const buf = Buffer.alloc(size * size * 4);
  const blend = (i, [r, g, b], a) => {
    const da = buf[i + 3] / 255;
    const oa = a + da * (1 - a);
    if (oa === 0) return;
    buf[i] = Math.round((r * a + buf[i] * da * (1 - a)) / oa);
    buf[i + 1] = Math.round((g * a + buf[i + 1] * da * (1 - a)) / oa);
    buf[i + 2] = Math.round((b * a + buf[i + 2] * da * (1 - a)) / oa);
    buf[i + 3] = Math.round(oa * 255);
  };
  const inset = size * (maskable ? 0.2 : pad);
  const area = size - inset * 2;
  const gap = area * 0.1;
  const k = (area - gap) / 2;
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      if (bg) blend(i, bg, maskable ? 1 : rrect(x, y, 0, 0, size, size, size * 0.22));
      for (let j = 0; j < 4; j++) {
        const kx = inset + (j % 2) * (k + gap);
        const ky = inset + Math.floor(j / 2) * (k + gap);
        const a = rrect(x, y, kx, ky, k, k, k * 0.28);
        if (a > 0) blend(i, j === 0 && live ? live : keys, a);
      }
    }
  return png(size, buf);
}

const BG = [15, 16, 18];
const KEY = [58, 61, 68];
const RED = [217, 58, 63];

mkdirSync('webapp/public', { recursive: true });
mkdirSync('agent/assets', { recursive: true });
for (const s of [192, 512]) writeFileSync(`webapp/public/icon-${s}.png`, draw(s, { bg: BG, keys: KEY, live: RED, pad: 0.18 }));
writeFileSync('webapp/public/icon-maskable-512.png', draw(512, { bg: BG, keys: KEY, live: RED, maskable: true }));
writeFileSync('webapp/public/apple-touch-icon.png', draw(180, { bg: BG, keys: KEY, live: RED, maskable: true }));
writeFileSync('agent/assets/icon.png', draw(512, { bg: BG, keys: KEY, live: RED, pad: 0.18 }));
// Tray: macOS template (black + alpha, the OS tints it) and a colored one for Windows.
writeFileSync('agent/assets/trayTemplate.png', draw(16, { keys: [0, 0, 0] }));
writeFileSync('agent/assets/trayTemplate@2x.png', draw(32, { keys: [0, 0, 0] }));
writeFileSync('agent/assets/tray.png', draw(32, { keys: [220, 222, 228], live: RED }));
console.log('Icons written.');
