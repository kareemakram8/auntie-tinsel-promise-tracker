// Draws the sweater as SVG. Each row of life is a band of knitted stitches.
// Same rows in, same sweater out.
const W = 44, H = 9, SW = 10, SH = 9;       // stitches per band, stitch size
const X0 = 180, Y0 = 118, BAND = H * SH;    // body origin
export const MAX_ROWS = 26;

import { PICTURES, pictureFor } from './motifs.js';

const NICE = [
  ['#8f1d2c', '#f6ead2', '#d9a441'], ['#1f4d3a', '#f6ead2', '#c8443c'],
  ['#f1e3c6', '#8f1d2c', '#1f4d3a'], ['#23405e', '#f6ead2', '#d9a441'],
];
const UGLY = [
  ['#ff3ea5', '#b6ff00', '#ff7a00', '#00e5ff'], ['#c6ff1a', '#8a2be2', '#ff2d2d', '#ffb3f3'],
  ['#ff8a00', '#00c2b2', '#ff2fd0', '#fff200'], ['#7a4b12', '#ff5fb7', '#d4ff3a', '#3547ff'],
];
const MOTIFS = [
  ['...#...', '#..#..#', '.#.#.#.', '..###..', '.#.#.#.', '#..#..#', '...#...'], // snowflake
  ['...o...', '...#...', '..###..', '.#####.', '..###..', '#######', '...o...'], // tree
  ['.##.##.', '#######', '#######', '#######', '.#####.', '..###..', '...#...'], // heart
  ['...#...', '..#.#..', '.#.o.#.', '#.ooo.#', '.#.o.#.', '..#.#..', '...#...'], // diamond
  ['...#...', '...#...', '.#####.', '...#...', '..###..', '...#...', '...o...'], // star
];
const MAYBE = ['..###..', '.#...#.', '.....#.', '...##..', '...#...', '.......', '...#...']; // a question mark
const LETTERS = { A: ['.##.', '#..#', '####', '#..#', '#..#'], G: ['.###', '#...', '#.##', '#..#', '.###'], I: ['###', '.#.', '.#.', '.#.', '###'], N: ['#..#', '##.#', '#.##', '#..#', '#..#'] };
const AGAIN = [0, 1, 2, 3, 4].map(y => [...'AGAIN'].map(c => LETTERS[c][y]).join('.'));
const DEER = ['#.#...#.#', '.##...##.', '..#####..', '.#######.', '.#o###o#.', '.#######.', '..#####..', '...###...'];

function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

export function band(row) {
  const r = rng(row.seed), pick = a => a[Math.floor(r() * a.length)];
  const g = [], extras = [];
  if (row.kind === 'kept') {
    const [bg, a, b] = pick(NICE), plain = pick(MOTIFS), pic = PICTURES[pictureFor(row.text, row.picture)], m = pic || plain, left = pic ? 1 : 2;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      let c = bg;
      if (y === 0 || y === H - 1) c = x % 2 ? (row.streak > 2 ? '#ffcf3f' : a) : bg;
      else { const ch = m[y - 1][x % 11 - left]; if (ch === '#') c = a; if (ch === 'o') c = b; if (!pic && y === 4 && x % 11 === 0) c = b; }
      g.push([x, y, c]);
    }
    for (let i = 0; i < Math.min(row.slips || 0, 4); i++) extras.push(thread(r)); // it was postponed first
    // Three kept in a row earns gold thread and stars.
    if (row.streak > 2) for (let i = 0; i < 5; i++) extras.push(`<g transform="translate(${i * 110} 40)"><path d="M0-15L4.4-5 15-4.6 7 2.5 9.6 13 0 7.2-9.6 13-7 2.5-15-4.6-4.4-5z" fill="#ffcf3f" stroke="#8a5a00" stroke-width="2"/></g>`);
  } else if (row.kind === 'pending') {
    // Cast on but not knitted: every other stitch is missing and the needle is still in.
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const mark = y > 0 && y < H - 1 && MAYBE[y - 1][x % 11 - 2] === '#';
      if (mark) g.push([x, y, '#e0ab4a']); else if ((x + y) % 2) g.push([x, y, '#d9cfba']);
    }
    extras.push(`<path d="M6 80H434" stroke="#e0ab4a" stroke-width="7" stroke-linecap="round"/><circle cx="430" cy="80" r="9" fill="#b3263a"/><path d="M14 80h400" stroke="#d9cfba" stroke-width="13" stroke-dasharray="4 6"/>`);
  } else if (row.kind === 'excuse') {
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) g.push([x, y, (x + y) % 7 === 0 ? '#8f7f66' : '#c9b998']);
    for (let i = 0; i < Math.min(3 + (row.slips || 1), 8); i++) extras.push(thread(r));
  } else {
    const pal = pick(UGLY), style = Math.floor(r() * 3);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      let c = style === 0 ? pal[(x >> 2) % 2] : style === 1 ? pal[Math.floor((x + y * 2) / 5) % 3] : pal[(((x >> 2) + (y >> 1)) % 2) * 2];
      if (r() < 0.07) c = pick(pal);
      if (r() < 0.022) c = '#241a17';                 // dropped stitch
      if (row.again && x > 7 && x < 35 && y > 0 && y < H - 1) c = AGAIN[y - 2]?.[x - 10] === '#' ? '#fff' : '#1a1210';
      g.push([x, y, c]);
    }
    const dx = 6 + Math.floor(r() * 24), tilt = Math.round(r() * 36 - 18);
    let d = '';
    DEER.forEach((l, y) => [...l].forEach((ch, x) => { if (ch !== '.') d += stitch(x, y, ch === 'o' ? '#fff' : '#5a2d0c'); }));
    if (!row.again) extras.push(`<g transform="translate(${dx * SW} 4) rotate(${tilt} 45 36)">${d}<circle cx="45" cy="56" r="8" fill="#ff1f1f" class="blink"/></g>`);
    // The thing you did not do, tumbling about upside down.
    const pic = row.again ? null : PICTURES[pictureFor(row.text, row.picture)];
    if (pic) [dx > 17 ? 25 : 266, dx > 17 ? 108 : 349].forEach(x => {
      let p = '', back = '';
      pic.forEach((l, y) => [...l].forEach((ch, i) => { if (ch !== '.') { p += stitch(i, y, ch === 'o' ? pal[1] : '#fff'); back += stitch(i, y, '#1a1210').replace('fill="#1a1210"', 'fill="#1a1210" stroke="#1a1210" stroke-width="4"'); } }));
      extras.push(`<g transform="translate(${x} 8) rotate(${Math.round(180 + r() * 36 - 18)} 45 32) scale(.9)">${back}${p}</g>`);
    });
    for (let i = 0; i < 7; i++) { if ((pic && i % 2) || (row.again && i > 0 && i < 6)) { r(); r(); r(); r(); continue; } const x = 25 + i * 62 + r() * 20, y = 8 + r() * 62;
      extras.push(r() < 0.5
        ? `<g><circle cx="${x}" cy="${y}" r="11" fill="${pick(pal)}" stroke="#fff" stroke-width="5" stroke-dasharray="3 3"/></g>`
        : `<g><circle cx="${x}" cy="${y}" r="10" fill="#fff" stroke="#222"/><circle cx="${x + r() * 7 - 3}" cy="${y + r() * 7 - 3}" r="5" fill="#111"/></g>`); }
    let wire = 'M0 74', bulbs = '';
    for (let i = 0; i < 11; i++) { const x = 20 + i * 40; wire += `Q${x} 90 ${x + 20} 74`; bulbs += `<ellipse cx="${x}" cy="85" rx="5" ry="8" fill="${pal[i % pal.length]}" stroke="#222" stroke-width=".8" class="blink" style="animation-delay:${(i % 4) * -0.35}s"/>`; }
    extras.push(`<path d="${wire}" fill="none" stroke="#174a25" stroke-width="3"/>${bulbs}`);
  }
  return { grid: g, extras: extras.join('') };
}

function thread(r) {
  const x = 40 + r() * 350, y = 20 + r() * 40, d = r() * 40 - 20;
  return `<g><path d="M${x} ${y}q${d} 26 ${-d / 2} 46t${d} 34" fill="none" stroke="#a08d6c" stroke-width="4" stroke-linecap="round"/><ellipse cx="${x}" cy="${y}" rx="7" ry="5" fill="#3b2f25"/></g>`;
}

function stitch(x, y, c) {
  const l = x * SW, t = y * SH, m = l + SW / 2, r = l + SW;
  return `<path d="M${l} ${t}l${SW / 2} 5v8l-${SW / 2}-5zM${r} ${t}l-${SW / 2} 5v8l${SW / 2}-5z" fill="${c}"/>`;
}
// One row on its own, for promises too old to still be on the sweater.
export function scrap(row) { const b = band(row); return { band: stitches(b.grid), bits: b.extras }; }

// One path per colour keeps the file small.
function stitches(grid) {
  const by = new Map();
  for (const [x, y, c] of grid) { const l = x * SW, t = y * SH; by.set(c, (by.get(c) || '') + `M${l} ${t}l5 5v8l-5-5zM${l + 10} ${t}l-5 5v8l5-5z`); }
  return [...by].map(([c, d]) => `<path d="${d}" fill="${c}"/>`).join('');
}
function plain(rows, a, b) { const g = []; for (let y = 0; y < rows; y++) for (let x = 0; x < W; x++) g.push([x, y, x % 4 < 2 ? a : b]); return stitches(g); }

// Promises still waiting do not count for or against you.
export function tally(rows) { const n = { kept: 0, broken: 0, excuse: 0, pending: 0 }; for (const r of rows) n[r.kind]++; return n; }
export function ugliness(rows) {
  const { kept, broken, excuse } = tally(rows), done = kept + broken + excuse;
  return done ? Math.round(100 * (broken + excuse * 0.4) / done) : 0;
}

export function sweater(allRows) {
  const rows = allRows.slice(-MAX_ROWS);
  const n = tally(rows), shown = Math.max(5, rows.length);           // a stub of plain knitting at first
  const bodyH = shown * BAND, bottom = Y0 + bodyH, right = X0 + W * SW, cx = X0 + W * SW / 2;
  const sleeve = Math.min(430, bodyH + 20), height = Math.max(bottom + 36, Y0 + 14 + sleeve * 0.94 + 34) + 14;
  const bands = [];
  for (let i = 0; i < shown; i++) {
    const row = rows[i];
    const b = row ? band(row) : { grid: Array.from({ length: W * H }, (_, k) => [k % W, Math.floor(k / W), (Math.floor(k / W) === 4 && k % 4 === 0) ? '#d8c7a4' : '#ece0c6']), extras: '' };
    bands.push({ y: Y0 + i * BAND, body: stitches(b.grid), extras: b.extras, row });
  }
  const label = r => `${{ kept: 'Kept', broken: 'Broken', excuse: 'Postponed', pending: 'Waiting' }[r.kind]}: ${r.text}${r.note ? ` ("${r.note}")` : ''}, ${r.day}`;
  const arm = side => {
    const t = side < 0 ? `translate(${X0 + 26} ${Y0 + 14}) rotate(20)` : `translate(${right - 26} ${Y0 + 14}) rotate(-20)`;
    const inner = bands.slice(0, Math.ceil(sleeve / BAND)).map((b, i) => `<g transform="translate(${side < 0 ? -112 : -50} ${i * BAND})">${b.body}</g>`).join('');
    return `<g transform="${t}"><g clip-path="url(#arm${side < 0 ? 'L' : 'R'})"><rect x="-140" width="280" height="${sleeve}" fill="#4a1a1f"/>${inner}<rect x="-140" width="280" height="${sleeve}" fill="url(#ply)"/><rect x="-130" y="${sleeve - 34}" width="260" height="40" fill="#7c1a27"/>${Array.from({ length: 18 }, (_, i) => `<rect x="${-120 + i * 14}" y="${sleeve - 34}" width="5" height="40" fill="#5f111c"/>`).join('')}<rect x="-96" width="192" height="${sleeve + 6}" fill="url(#fold)"/></g></g>`;
  };
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-60 50 920 ${height - 50}" role="group" aria-label="Your sweater: ${n.kept} kept, ${n.broken} broken, ${n.excuse} postponed, ${n.pending} waiting">
<style>.blink{animation:bl 1.4s steps(2,jump-none) infinite}@keyframes bl{from{opacity:1}to{opacity:.35}}@media (prefers-reduced-motion:reduce){.blink{animation:none}}</style>
<defs>
<pattern id="ply" width="10" height="9" patternUnits="userSpaceOnUse"><path d="M.9 2.2L4 5.3M.9 5.2L4 8.3M9.1 2.2L6 5.3M9.1 5.2L6 8.3" stroke="#fff" stroke-opacity=".3" stroke-width=".9" stroke-linecap="round"/><path d="M5 0V9M0 0V9M10 0V9" stroke="#000" stroke-opacity=".2" stroke-width="1.1"/><path d="M0 8.2L5 4M10 8.2L5 4" stroke="#000" stroke-opacity="0"/></pattern>
<linearGradient id="fold"><stop offset="0" stop-color="#000" stop-opacity=".26"/><stop offset=".13" stop-color="#000" stop-opacity=".04"/><stop offset=".3" stop-color="#fff" stop-opacity=".07"/><stop offset=".55" stop-color="#000" stop-opacity=".05"/><stop offset=".72" stop-color="#fff" stop-opacity=".06"/><stop offset=".88" stop-color="#000" stop-opacity=".05"/><stop offset="1" stop-color="#000" stop-opacity=".26"/></linearGradient>
<clipPath id="body"><path d="M${X0} ${Y0 + 26}Q${X0 + 40} ${Y0 - 14} ${cx - 86} ${Y0 - 34}Q${cx} ${Y0 + 46} ${cx + 86} ${Y0 - 34}Q${right - 40} ${Y0 - 14} ${right} ${Y0 + 26}V${bottom + 36}H${X0}z"/></clipPath>
<clipPath id="armL"><path d="M-6 0L-62 14Q-92 26-92 70L-76 ${sleeve}H-6L44 90z"/></clipPath>
<clipPath id="armR"><path d="M6 0L62 14Q92 26 92 70L76 ${sleeve}H6L-44 90z"/></clipPath>
</defs>
<g aria-hidden="true">${arm(-1)}${arm(1)}</g>
<g clip-path="url(#body)"><rect x="${X0}" y="${Y0 - 50}" width="${W * SW}" height="${bodyH + 100}" fill="#4a1a1f"/>
<g transform="translate(${X0} ${Y0 - 45})">${plain(5, '#8f1d2c', '#7c1a27')}</g>
${bands.map((b, i) => `<g transform="translate(${X0} ${b.y})"><g class="band" data-at="${i}"${b.row ? ` data-row="${esc(b.row.id)}" data-kind="${b.row.kind}"` : ''}>${b.body}</g></g>`).join('')}
<g transform="translate(${X0} ${Y0 - 45})" pointer-events="none"><rect width="${W * SW}" height="${bodyH + 90}" fill="url(#ply)"/><rect y="-5" width="${W * SW}" height="${bodyH + 95}" fill="url(#fold)"/></g>
<g aria-hidden="true">${bands.filter(b => b.extras).map(b => `<g transform="translate(${X0} ${b.y})"><g class="bits" data-for="${esc(b.row.id)}">${b.extras}</g></g>`).join('')}</g>
${bands.filter(b => b.row).map(b => `<rect class="hit" data-open="${esc(b.row.id)}" x="${X0}" y="${b.y}" width="${W * SW}" height="${BAND}" fill="transparent" tabindex="0" role="button" aria-label="${esc(label(b.row))}"><title>${esc(label(b.row))}</title></rect>`).join('')}
<g transform="translate(${X0} ${bottom})">${plain(4, '#8f1d2c', '#7c1a27')}</g></g>
<path d="M${cx - 86} ${Y0 - 34}Q${cx} ${Y0 + 46} ${cx + 86} ${Y0 - 34}" fill="none" stroke="#5f111c" stroke-width="20"/><path d="M${cx - 86} ${Y0 - 34}Q${cx} ${Y0 + 46} ${cx + 86} ${Y0 - 34}" fill="none" stroke="#a92a3b" stroke-width="16" stroke-dasharray="5 4"/>
</svg>`;
}
