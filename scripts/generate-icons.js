// 生成最小有效 PNG 图标 (48x48 单色圆形)
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const imagesDir = path.join(__dirname, '..', 'images');
if (!fs.existsSync(imagesDir)) fs.mkdirSync(imagesDir, { recursive: true });

function crc32(buf) {
  let c = 0xFFFFFFFF;
  const t = new Int32Array(256);
  for (let i = 0; i < 256; i++) {
    let v = i;
    for (let j = 0; j < 8; j++) v = (v & 1) ? (0xEDB88320 ^ (v >>> 1)) : (v >>> 1);
    t[i] = v;
  }
  for (let i = 0; i < buf.length; i++) c = t[(c ^ buf[i]) & 0xFF] ^ (c >>> 8);
  return (c ^ 0xFFFFFFFF) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const t = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(Buffer.concat([t, data])));
  return Buffer.concat([len, t, data, crc]);
}

function makeIcon(hexColor, shape) {
  const W = 48, H = 48;
  const r = parseInt(hexColor.slice(0,2),16), g = parseInt(hexColor.slice(2,4),16), b = parseInt(hexColor.slice(4,6),16);
  const rows = [];
  for (let y = 0; y < H; y++) {
    const row = [0]; // filter None
    for (let x = 0; x < W; x++) {
      const cx = W/2, cy = H/2;
      let inside = false;
      if (shape === 'circle') {
        inside = Math.sqrt((x-cx)**2 + (y-cy)**2) <= 18;
      } else if (shape === 'home') {
        // house: triangle roof + square body
        const roof = y >= 8 && y <= 24 && Math.abs(x - cx) <= (24 - y);
        const body = y > 24 && y <= 40 && x >= 14 && x <= 34;
        inside = roof || body;
      } else if (shape === 'grid') {
        // 2x2 grid
        const bx = x - 12, by = y - 10;
        const inRow = (by >= 0 && by <= 12) || (by >= 16 && by <= 28);
        const inCol = (bx >= 0 && bx <= 12) || (bx >= 16 && bx <= 28);
        inside = inRow && inCol && bx >= 0 && bx <= 28 && by >= 0 && by <= 28;
      } else if (shape === 'user') {
        // head circle + body
        const head = Math.sqrt((x-cx)**2 + (y-16)**2) <= 8;
        const body = y >= 28 && y <= 40 && Math.abs(x - cx) <= 12;
        inside = head || body;
      } else if (shape === 'search') {
        // magnifying glass
        const ring = Math.abs(Math.sqrt((x-20)**2 + (y-20)**2) - 10) <= 2;
        const handle = x >= 28 && x <= 38 && y >= 28 && y <= 32 && Math.abs(x-33 - (y-30)) <= 1;
        inside = ring || handle;
      } else if (shape === 'palette') {
        // painter palette: oval + thumb hole + brush handle
        const oval = ((x - 22) ** 2) / 230 + ((y - 24) ** 2) / 165 <= 1;
        const hole = Math.sqrt((x - 18) ** 2 + (y - 18) ** 2) <= 5;
        const notch = x > 28 && y > 27 && ((x - 31) ** 2 + (y - 30) ** 2) < 45;
        const brush = x >= 30 && x <= 39 && y >= 10 && y <= 38 && Math.abs((x - 34) - (y - 24) * 0.22) <= 2;
        inside = (oval && !hole && !notch) || brush;
      }
      if (inside) row.push(r, g, b, 255);
      else row.push(0, 0, 0, 0);
    }
    rows.push(Buffer.from(row));
  }
  const raw = Buffer.concat(rows);
  const compressed = zlib.deflateSync(raw);
  const sig = Buffer.from([137,80,78,71,13,10,26,10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4);
  ihdr[8]=8; ihdr[9]=6; // 8-bit RGBA
  return Buffer.concat([sig, chunk('IHDR', ihdr), chunk('IDAT', compressed), chunk('IEND', Buffer.alloc(0))]);
}

const icons = [
  ['tab_home.png',         'F5A623', 'home'],
  ['tab_home_active.png',  '2D5016', 'home'],
  ['tab_square.png',       'F5A623', 'grid'],
  ['tab_square_active.png','2D5016', 'grid'],
  ['tab_art.png',          'F5A623', 'palette'],
  ['tab_art_active.png',   '2D5016', 'palette'],
  ['tab_profile.png',      'F5A623', 'user'],
  ['tab_profile_active.png','2D5016','user'],
  ['search.png',           '999999', 'search'],
  ['default-avatar.png',   'CCCCCC', 'user'],
];

for (const [name, color, shape] of icons) {
  const buf = makeIcon(color, shape);
  fs.writeFileSync(path.join(imagesDir, name), buf);
  console.log(`${name} (${buf.length} bytes)`);
}
console.log('Done!');
