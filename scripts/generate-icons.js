/**
 * generate-icons.js
 * Creates icon16.png, icon48.png, icon128.png from icon.svg
 * Uses only Node.js built-ins — no external npm packages needed.
 * The icons are simple coloured PNGs encoded manually.
 */

const fs   = require('fs');
const path = require('path');

// We'll create minimal valid PNG files programmatically.
// Each icon is a solid dark square (#1a1a2e) with an orange-ish circle
// representing the HC brand — no native canvas needed.

const zlib = require('zlib');

// ── Tiny PNG encoder ────────────────────────────────────────────────────────
function crc32(buf) {
  let crc = 0xFFFFFFFF;
  const table = crc32.table || (crc32.table = (() => {
    const t = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = (c & 1) ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
      t[n] = c;
    }
    return t;
  })());
  for (let i = 0; i < buf.length; i++) crc = table[(crc ^ buf[i]) & 0xFF] ^ (crc >>> 8);
  return (crc ^ 0xFFFFFFFF) >>> 0;
}

function chunk(type, data) {
  const typeBytes = Buffer.from(type, 'ascii');
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length, 0);
  const body = Buffer.concat([typeBytes, data]);
  const crcBuf = Buffer.alloc(4); crcBuf.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([len, body, crcBuf]);
}

function encodePNG(width, height, rgbaRows) {
  const sig = Buffer.from([137,80,78,71,13,10,26,10]);

  // IHDR
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0); ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; ihdr[9] = 2; // 8-bit RGB (no alpha for simplicity)
  const ihdrChunk = chunk('IHDR', ihdr);

  // IDAT – raw scanlines, each prefixed with filter byte 0
  const raw = Buffer.alloc(height * (1 + width * 3));
  for (let y = 0; y < height; y++) {
    const offset = y * (1 + width * 3);
    raw[offset] = 0; // filter None
    for (let x = 0; x < width; x++) {
      const px = rgbaRows[y][x];
      raw[offset + 1 + x * 3]     = px[0];
      raw[offset + 1 + x * 3 + 1] = px[1];
      raw[offset + 1 + x * 3 + 2] = px[2];
    }
  }
  const compressed = zlib.deflateSync(raw);
  const idatChunk  = chunk('IDAT', compressed);
  const iendChunk  = chunk('IEND', Buffer.alloc(0));

  return Buffer.concat([sig, ihdrChunk, idatChunk, iendChunk]);
}

// ── Draw icon pixels ────────────────────────────────────────────────────────
function drawIcon(size) {
  const BG     = [0x1a, 0x1a, 0x2e]; // dark navy
  const ACCENT = [0xe8, 0x66, 0x34]; // HC orange
  const WHITE  = [0xf0, 0xf0, 0xf8];

  const cx = size / 2;
  const cy = size / 2;
  const outerR = size * 0.42; // outer circle radius
  const innerR = size * 0.28; // inner white circle
  const barW   = size * 0.08; // magnifier handle width
  const barLen = size * 0.22; // magnifier handle length

  const rows = [];
  for (let y = 0; y < size; y++) {
    const row = [];
    for (let x = 0; x < size; x++) {
      const dx = x - cx, dy = y - cy;
      const dist = Math.sqrt(dx * dx + dy * dy);

      // Rounded-rect background (simulate with soft corners)
      const cornerR = size * 0.18;
      const inBg = x >= cornerR && x <= size - cornerR && y >= 0 && y <= size ||
                   y >= cornerR && y <= size - cornerR && x >= 0 && x <= size ||
                   (Math.sqrt(Math.pow(x - cornerR, 2) + Math.pow(y - cornerR, 2)) <= cornerR) ||
                   (Math.sqrt(Math.pow(x - (size-cornerR), 2) + Math.pow(y - cornerR, 2)) <= cornerR) ||
                   (Math.sqrt(Math.pow(x - cornerR, 2) + Math.pow(y - (size-cornerR), 2)) <= cornerR) ||
                   (Math.sqrt(Math.pow(x - (size-cornerR), 2) + Math.pow(y - (size-cornerR), 2)) <= cornerR);

      // Magnifier circle (orange ring)
      const circleOff = size * 0.06; // shift circle slightly up-left
      const ccx = cx - circleOff * 0.3, ccy = cy - circleOff * 0.5;
      const cd  = Math.sqrt((x-ccx)**2 + (y-ccy)**2);
      const ringThick = Math.max(1, size * 0.07);
      const inRing  = cd <= outerR * 0.75 && cd >= outerR * 0.75 - ringThick;
      const inFill  = cd < outerR * 0.75 - ringThick;

      // Handle
      const angle = Math.PI / 4; // 45 degrees
      const hx = ccx + Math.cos(angle) * outerR * 0.75;
      const hy = ccy + Math.sin(angle) * outerR * 0.75;
      const ex = hx + Math.cos(angle) * size * 0.2;
      const ey = hy + Math.sin(angle) * size * 0.2;
      // Point-to-line distance
      const A = x - hx, B = y - hy, C = ex - hx, D = ey - hy;
      const dot = A*C + B*D, lenSq = C*C + D*D;
      const t = Math.max(0, Math.min(1, lenSq > 0 ? dot/lenSq : 0));
      const nearX = hx + t*C, nearY = hy + t*D;
      const handleDist = Math.sqrt((x-nearX)**2 + (y-nearY)**2);
      const inHandle = handleDist <= Math.max(1, size * 0.07) && t >= 0 && t <= 1;

      let color;
      if (inRing || inHandle) color = ACCENT;
      else if (inFill)         color = BG;
      else                     color = BG;

      row.push(color);
    }
    rows.push(row);
  }
  return rows;
}

// ── Write PNGs ──────────────────────────────────────────────────────────────
const iconsDir = path.join(__dirname, '..', 'icons');

for (const size of [16, 48, 128]) {
  const pixels = drawIcon(size);
  const png    = encodePNG(size, size, pixels);
  const out    = path.join(iconsDir, `icon${size}.png`);
  fs.writeFileSync(out, png);
  console.log(`✓ Generated icons/icon${size}.png (${size}×${size})`);
}

console.log('\nAll icons generated successfully!');
