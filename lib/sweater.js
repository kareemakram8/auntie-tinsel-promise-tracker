// Draws one sweater as SVG: five promise rows, with patterned trim between
// them. Same rows in, same sweater out.
import { PICTURES, pictureFor } from './motifs.js';
import { SLOTS } from './store.js';

const W = 56, H = 9, SW = 10, SH = 9, TRIM = 3;      // stitches across, rows of stitches per promise, stitch size, trim height
const BAND = H * SH, STEP = BAND + TRIM * SH;        // one promise, and one promise with its trim
const X0 = 160, YOKE = 63, Y0 = 135;                 // left edge, top of the wool, first promise
const BW = W * SW, RIGHT = X0 + BW, CX = X0 + BW / 2, BOTTOM = Y0 + SLOTS * STEP, HEM = BOTTOM + TRIM * SH, END = HEM + 45;

// Background, main, accent. Each slot takes the next, so no two rows on a sweater match.
const NICE = [
  ['#8f1d2c', '#f6ead2', '#f0b93a'], ['#1f4d3a', '#f6ead2', '#e0564a'], ['#f1e3c6', '#8f1d2c', '#1f6b4a'],
  ['#23405e', '#f6ead2', '#f0b93a'], ['#7a2f52', '#fbe3d6', '#8fd0b4'], ['#f1e3c6', '#23405e', '#c8443c'],
];
const UGLY = [
  ['#ff3ea5', '#b6ff00', '#ff7a00', '#00e5ff'], ['#8a2be2', '#c6ff1a', '#ff2d2d', '#ffb3f3'],
  ['#ff8a00', '#00c2b2', '#ff2fd0', '#fff200'], ['#3547ff', '#ff5fb7', '#d4ff3a', '#ff7a00'], ['#ff2d2d', '#00e0a4', '#ffe600', '#b14bff'],
];
const TWINE = { wool: '#cdbb97', dark: '#9a8763', faint: '#e2d5b6' }, GOLD = '#ffcf3f', INSIDE = '#4a1a1f';
const ORNAMENTS = [
  ['...#...', '#..#..#', '.#.#.#.', '..###..', '.#.#.#.', '#..#..#', '...#...'], // snowflake
  ['...#...', '..###..', '.#####.', '..###..', '.#####.', '#######', '...o...'], // tree
  ['.......', '.##.##.', '#######', '#######', '.#####.', '..###..', '...#...'], // heart
  ['...#...', '..#.#..', '.#.o.#.', '#.ooo.#', '.#.o.#.', '..#.#..', '...#...'], // diamond
  ['...#...', '..###..', '#######', '.#####.', '.#####.', '##...##', '.......'], // star
];
// P is the promise's own picture, x an ornament. Five of these sit across a row.
const LAYOUTS = ['PxPxP', 'xPxPx', 'PPxPP', 'xPPPx', 'PxxxP'];
const MAYBE = ['..###..', '.#...#.', '.....#.', '...##..', '...#...', '.......', '...#...'];
const LETTERS = { A: ['.##.', '#..#', '####', '#..#', '#..#'], G: ['.###', '#...', '#.##', '#..#', '.###'], I: ['###', '.#.', '.#.', '.#.', '###'], N: ['#..#', '##.#', '#.##', '#..#', '#..#'], '!': ['#', '#', '#', '.', '#'] };
const DEER = ['#.#...#.#', '.##...##.', '..#####..', '.#######.', '.#o###o#.', '.#######.', '..#####..', '...###...'];

function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const V = (x, y) => { const l = x * SW, t = y * SH; return `M${l} ${t}l5 5v8l-5-5zM${l + 10} ${t}l-5 5v8l5-5z`; };
// One path per colour keeps the file small.
function stitches(grid) {
  const by = new Map();
  for (const [x, y, c] of grid) by.set(c, (by.get(c) || '') + V(x, y));
  return [...by].map(([c, d]) => `<path d="${d}" fill="${c}"/>`).join('');
}
const art = (rows, colour) => rows.map((l, y) => [...l].map((ch, x) => ch === '.' ? '' : `<path d="${V(x, y)}" fill="${colour(ch)}"/>`).join('')).join('');
const blocks = rows => rows.map((l, y) => [...l].map((ch, x) => ch === '.' ? '' : `<path d="M${x * SW} ${y * SH + 2}h10v9h-10z"/>`).join('')).join('');
const star = (x, y, k = 1) => `<g transform="translate(${x} ${y}) scale(${k})"><path d="M0-15L4.4-5 15-4.6 7 2.5 9.6 13 0 7.2-9.6 13-7 2.5-15-4.6-4.4-5z" fill="${GOLD}" stroke="#8a5a00" stroke-width="2"/></g>`;
const eye = (x, y, r, k = 1) => `<g><circle cx="${x}" cy="${y}" r="${12 * k}" fill="#fff" stroke="#222" stroke-width="1.5"/><circle cx="${x + r() * 8 - 4}" cy="${y + r() * 8 - 4}" r="${6 * k}" fill="#111"/></g>`;
const pom = (x, y, c) => `<g><circle cx="${x}" cy="${y}" r="11" fill="${c}" stroke="#fff" stroke-width="5" stroke-dasharray="3 3"/></g>`;
function thread(x, y, r, colour = TWINE.dark) { const d = r() * 36 - 18; return `<g><path d="M${x} ${y}q${d} 24 ${-d / 2} 42t${d} 30" fill="none" stroke="${colour}" stroke-width="4.5" stroke-linecap="round"/></g>`; }

// The picture for a promise. Without one, the seed picks an ornament, so it still has its own.
const motif = row => PICTURES[pictureFor(row.text, row.picture)] || ORNAMENTS[row.seed % ORNAMENTS.length].map(l => `.${l}.`);
const inMotif = (m, x, y) => m[y - 1]?.[x] ?? '.';
// Column inside one of the five panels. The odd stitch out is split between the edges.
const panel = x => ({ at: Math.floor(x / 11), col: x % 11 - 1 });

export function band(row, slot = row.slot ?? 0) {
  let swatchAt = 0;                                   // where to cut a small swatch so it shows the promise's picture
  const r = rng(row.seed), pick = a => a[Math.floor(r() * a.length)], g = [], extras = [], m = motif(row);
  const nice = NICE[(slot + (row.sweater ?? 0)) % NICE.length], layout = LAYOUTS[(slot + row.seed) % LAYOUTS.length], orn = ORNAMENTS[(row.seed + 1 + slot) % ORNAMENTS.length];
  const each = fn => { for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const c = fn(x, y); if (c) g.push([x, y, c]); } };
  const drawn = (x, y) => { if (y < 1 || y > 7) return '.'; const { at, col } = panel(x); return layout[at] === 'P' ? inMotif(m, col, y) : layout[at] ? orn[y - 1][col - 1] ?? '.' : '.'; };

  if (row.kind === 'kept') {
    swatchAt = layout.indexOf('P') * 110;
    const [bg, a, b] = nice, streak = row.streak > 2;
    each((x, y) => { if (y === 0 || y === H - 1) return x % 2 ? GOLD : bg; const ch = drawn(x, y); return ch === '#' ? a : ch === 'o' ? b : bg; });
    // Gold beads between the panels, and proper stars for three in a row.
    for (let i = 1; i < 5; i++) extras.push(streak ? star(i * 110, 40) : `<circle cx="${i * 110}" cy="41" r="4.5" fill="${GOLD}" stroke="#8a5a00" stroke-width="1.2"/>`);
    if (streak) extras.push(star(14, 40, .8), star(BW - 14, 40, .8));
    for (let i = 0; i < Math.min(row.slips || 0, 4); i++) extras.push(thread(60 + r() * 440, 44, r)); // it was postponed first
  } else if (row.kind === 'pending') {
    // Cast on: every other stitch is still missing, but you can already see what it will be.
    each((x, y) => {
      const { at, col } = panel(x), ch = y < 1 || y > 7 || at > 4 ? '.' : at % 2 ? MAYBE[y - 1][col - 1] ?? '.' : inMotif(m, col, y);
      if (ch !== '.') return at % 2 ? '#e0ab4a' : ch === 'o' ? '#e0ab4a' : nice[0] === '#f1e3c6' ? nice[1] : nice[0];
      return (x + y) % 2 ? '#e4d8bc' : null;
    });
    extras.push(`<g><path d="M6 80H${BW - 6}" stroke="#e0ab4a" stroke-width="7" stroke-linecap="round"/><path d="M14 80h${BW - 40}" stroke="#e4d8bc" stroke-width="13" stroke-dasharray="4 6"/><circle cx="${BW - 10}" cy="80" r="10" fill="#b3263a"/></g>`);
  } else if (row.kind === 'excuse') {
    // It starts well, then she runs out of patience: stitches thin out to the right.
    const from = 24, edge = y => from + Math.abs(y - 4) * 2 + r() * 3, ends = Array.from({ length: H }, (_, y) => edge(y));
    each((x, y) => {
      if (x > ends[y] + 20 || (x > ends[y] && r() < (x - ends[y]) / 18)) return null;
      const { at, col } = panel(x), ch = y > 0 && y < 8 && at % 2 === 0 ? inMotif(m, col, y) : '.';
      return ch === '#' ? '#7d6a47' : ch === 'o' ? '#b3263a' : (x + y) % 7 ? TWINE.wool : TWINE.faint;
    });
    for (let i = 0; i < Math.min(5 + (row.slips || 1), 10); i++) extras.push(thread(ends[i % H] * SW + 40 + r() * 230, 6 + r() * 44, r, i % 3 ? TWINE.dark : TWINE.wool));
    extras.push(`<g><path d="M${BW - 150} 58q34-44 62-6t66-18" fill="none" stroke="${TWINE.wool}" stroke-width="5" stroke-linecap="round"/></g>`);
  } else {
    const again = Number(row.again) || 0, pal = UGLY[(slot + (row.sweater ?? 0) + (row.seed % 2)) % UGLY.length], style = Math.floor(r() * 3);
    const word = again ? ['A', 'G', 'A', 'I', 'N', ...'!'.repeat(Math.min(again - 1, 3))] : [], wide = word.reduce((n, c) => n + LETTERS[c][0].length + 1, -1), from = Math.round((W - wide) / 2);
    const text = [0, 1, 2, 3, 4].map(y => word.map(c => LETTERS[c][y]).join('.'));
    each((x, y) => {
      if (again && x >= from - 2 && x < from + wide + 2 && y > 0 && y < 8) return text[y - 2]?.[x - from] === '#' ? '#fff' : '#1a1210';
      if (r() < 0.05) return pick(pal);
      if (r() < 0.02) return '#241a17';               // dropped stitch
      return style === 0 ? pal[(x >> 2) % 2] : style === 1 ? pal[Math.floor((x + y * 2) / 5) % 3] : pal[(((x >> 2) + (y >> 1)) % 2) * 2];
    });
    // The thing you did not do, crooked but always recognisable.
    const crooked = (x, turn, k) => `<g transform="translate(${x} 8) rotate(${turn} 45 32) scale(${k})"><g stroke="#1a1210" stroke-width="7" stroke-linejoin="round" fill="#1a1210">${blocks(m)}</g><g fill="#fff">${blocks(m)}</g>${art(m, ch => ch === 'o' ? pal[1] === '#b6ff00' || pal[1] === '#c6ff1a' ? '#ff2d2d' : pal[1] : '#fff')}</g>`;
    const tilt = () => (r() < .5 ? -1 : 1) * Math.round(14 + r() * 14);
    if (again) { extras.push(crooked(12, tilt(), .92), crooked(BW - 96, tilt(), .92)); } else {
      const flip = r() < .5; swatchAt = flip ? 30 : 310;
      const dx = flip ? 330 : 140, turn = Math.round(r() * 36 - 18);
      extras.push(crooked(flip ? 40 : 320, tilt(), .95), crooked(flip ? 175 : 445, tilt(), .95));
      extras.push(`<g transform="translate(${dx} 3) rotate(${turn} 45 36)">${art(DEER, ch => ch === 'o' ? '#fff' : '#5a2d0c')}<circle cx="45" cy="56" r="8.5" fill="#ff1f1f" class="blink"/></g>`);
    }
    // More of everything each time it happens again.
    const spots = again ? [120, BW - 118, 104, BW - 104] : [22, 125, 285, 432, 540];
    spots.slice(0, again ? 1 + again : 5).forEach((x, i) => extras.push(i % 2 && !again ? pom(x, 18 + r() * 44, pick(pal)) : eye(x, 16 + r() * 46, r, again ? 1 + Math.min(again, 4) * .08 : 1)));
    if (again > 1) for (let i = 0; i < 14; i++) extras.push(`<path d="M${20 + i * 40} 72l${r() * 16 - 8} 26" stroke="${pal[i % 4]}" stroke-width="5" stroke-linecap="round"/>`);
    let wire = 'M0 76', bulbs = '';
    for (let i = 0; i < 14; i++) { const x = 20 + i * 40; wire += `Q${x} 92 ${x + 20} 76`; bulbs += `<ellipse cx="${x}" cy="87" rx="5" ry="8" fill="${pal[i % pal.length]}" stroke="#222" stroke-width=".8" class="blink" style="animation-delay:${(i % 4) * -0.35}s"/>`; }
    extras.push(`<g><path d="${wire}" fill="none" stroke="#174a25" stroke-width="3"/>${bulbs}</g>`);
  }
  return { grid: g, extras: extras.join(''), at: swatchAt };
}

// An empty place looks like a knitting chart: marked out, waiting for wool.
const EMPTY = (() => { const g = []; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const edge = 5 + (x % 7 < 3 ? 1 : 0) - (x % 5 === 0 ? 1 : 0);
    if (y >= edge) g.push([x, y, (x + y) % 3 ? '#cbb88d' : '#bba577']);   // a few rows done, live stitches on top
  }
  const loops = Array.from({ length: W / 2 }, (_, i) => `<path d="M${i * 20 + 4} 44c-3-16 15-16 12 0" />`).join('');
  return `<rect width="${BW}" height="${BAND}" fill="#3a1418"/>${stitches(g)}<g fill="none" stroke="#d9c79d" stroke-width="3.5" stroke-linecap="round">${loops}</g><path d="M-4 34H${BW + 4}" stroke="#e0ab4a" stroke-width="6"/><path d="M-4 32.500H${BW + 4}" stroke="#fff" stroke-opacity=".45" stroke-width="1.5"/>`;
})();
function trim(i) { const g = [], [a, b] = i % 2 ? ['#1f4d3a', '#f1e3c6'] : ['#8f1d2c', '#f1e3c6']; for (let y = 0; y < TRIM; y++) for (let x = 0; x < W; x++) g.push([x, y, y === 1 ? (x % 4 < 2 ? b : a) : (x + (y ? 2 : 0)) % 4 === 0 ? b : a]); return stitches(g); }
const ribs = (cols, rows, a = '#96202f', b = '#701724') => { const g = []; for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) g.push([x, y, x % 3 === 2 ? b : a]); return stitches(g); };
const yoke = (() => { const g = []; for (let y = 0; y < 8; y++) for (let x = 0; x < W; x++) { const c = (x + 28) % 14, on = (y === 2 && c === 0) || (y === 3 && (c === 1 || c === 13 || c === 0)) || (y === 4 && c !== 7 && (c < 3 || c > 11)) || (y === 5 && (c === 1 || c === 13 || c === 0)) || (y === 6 && c === 0) || (y === 4 && c === 7); g.push([x, y, on ? '#f1e3c6' : '#8f1d2c']); } return stitches(g); })();

export function scrap(row) { const b = band(row); return { band: stitches(b.grid), bits: b.extras, at: b.at }; }

// Promises still waiting do not count for or against you.
export function tally(rows) { const n = { kept: 0, broken: 0, excuse: 0, pending: 0 }; for (const r of rows) n[r.kind]++; return n; }
export function ugliness(rows) {
  const { kept, broken, excuse } = tally(rows), done = kept + broken + excuse;
  return done ? Math.round(100 * (broken + excuse * 0.4) / done) : 0;
}
// Every sweater she has made, oldest first, each with its own rows and score.
export function wardrobe(rows) {
  const all = new Map();
  rows.forEach((r, i) => { const n = r.sweater ?? Math.floor(i / SLOTS); if (!all.has(n)) all.set(n, []); all.get(n).push(r); });
  return [...all].sort(([a], [b]) => a - b).map(([n, own]) => ({ n, rows: own, counts: tally(own), ugliness: ugliness(own) }));
}

const COLOURS = row => row.kind === 'kept' ? null : row.kind === 'broken' ? UGLY : row.kind === 'excuse' ? [TWINE.wool, TWINE.faint] : ['#e4d8bc', '#c9a45c'];
function sleeve(slots) {
  // Sleeves carry each promise's colours, not its picture, so the rows stay the story.
  const cols = 20, g = [];
  slots.forEach((row, i) => { for (let y = 0; y < 8; y++) for (let x = 0; x < cols; x++) {
    let c = (x + y) % 4 ? '#d8c69e' : '#c4ae80';
    if (row?.kind === 'kept') { const [bg, a] = NICE[(i + (row.sweater ?? 0)) % NICE.length]; c = y === 0 || y === 7 ? (x % 2 ? GOLD : bg) : (y === 3 || y === 4) && x % 4 < 2 ? a : bg; }
    else if (row?.kind === 'broken') { const p = UGLY[(i + (row.sweater ?? 0) + (row.seed % 2)) % UGLY.length]; c = p[((x >> 1) + (y >> 1)) % 3]; }
    else if (row) { const [a, b] = COLOURS(row); c = (x + y) % 3 ? a : b; }
    g.push([x, i * 9 + y, c]);
  } for (let x = 0; x < cols; x++) g.push([x, i * 9 + 8, x % 4 < 2 ? '#f1e3c6' : i % 2 ? '#1f4d3a' : '#8f1d2c']); });
  return stitches(g);
}

export function sweater(rows) {
  const slots = Array(SLOTS).fill(null), n = tally(rows);
  rows.slice(-SLOTS).forEach((r, i) => { slots[r.slot ?? i] = r; });
  const label = r => `${{ kept: 'Kept', broken: 'Broken', excuse: 'Postponed', pending: 'Waiting' }[r.kind]}: ${r.text}${r.note ? ` ("${r.note}")` : ''}, ${r.day}`;
  const at = i => Y0 + TRIM * SH + i * STEP, SL = 45 * SH, cuff = SL + 8;
  const bands = slots.map((row, i) => { const b = row && band({ ...row }, i); return { row, y: at(i), body: b ? stitches(b.grid) : EMPTY, extras: b ? b.extras : '', at: b?.at }; });
  const wool = sleeve(slots), sleeveShape = `M-96 26Q-84-14-34-22L44-6 62 90 40 ${SL}H-74z`;
  const arm = side => `<g transform="translate(${side < 0 ? X0 + 34 : RIGHT - 34} ${Y0 - 4}) scale(${side < 0 ? 1 : -1} 1) rotate(17)"><g clip-path="url(#arm)"><rect x="-110" y="-40" width="220" height="${SL + 80}" fill="${INSIDE}"/><g transform="translate(-100 -20)">${wool}<rect width="200" height="${SL + 20}" fill="url(#ply)"/></g><rect x="-110" y="-40" width="190" height="${SL + 60}" fill="url(#fold)"/></g>
<g transform="translate(-79 ${SL - 6})"><path d="M0 6Q0 0 6 0H118Q124 0 124 6L118 46Q117 52 111 52H13Q7 52 6 46z" fill="#96202f"/>${Array.from({ length: 11 }, (_, i) => `<path d="M${12 + i * 10} 3v46" stroke="#5f111c" stroke-width="3.5" stroke-linecap="round"/>`).join('')}</g></g>`;
  const neck = `M${CX - 92} ${YOKE - 3}Q${CX} ${YOKE + 74} ${CX + 92} ${YOKE - 3}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-38 34 956 ${END - 18}" role="group" aria-label="Your sweater: ${n.kept} kept, ${n.broken} broken, ${n.excuse} postponed, ${n.pending} waiting, ${SLOTS - slots.filter(Boolean).length} empty">
<style>.blink{animation:bl 1.4s steps(2,jump-none) infinite}@keyframes bl{from{opacity:1}to{opacity:.35}}@media (prefers-reduced-motion:reduce){.blink{animation:none}}</style>
<defs>
<pattern id="ply" width="10" height="9" patternUnits="userSpaceOnUse"><path d="M.9 2.2L4 5.3M.9 5.2L4 8.3M9.1 2.2L6 5.3M9.1 5.2L6 8.3" stroke="#fff" stroke-opacity=".3" stroke-width=".9" stroke-linecap="round"/><path d="M5 0V9M0 0V9M10 0V9" stroke="#000" stroke-opacity=".2" stroke-width="1.1"/></pattern>
<linearGradient id="fold"><stop offset="0" stop-color="#000" stop-opacity=".3"/><stop offset=".12" stop-color="#000" stop-opacity=".04"/><stop offset=".3" stop-color="#fff" stop-opacity=".07"/><stop offset=".55" stop-color="#000" stop-opacity=".05"/><stop offset=".72" stop-color="#fff" stop-opacity=".06"/><stop offset=".88" stop-color="#000" stop-opacity=".05"/><stop offset="1" stop-color="#000" stop-opacity=".3"/></linearGradient>
<clipPath id="body"><path d="M${X0 + 26} ${Y0 + 8}Q${X0 + 90} ${YOKE + 22} ${CX - 92} ${YOKE - 6}${neck.slice(neck.indexOf('Q'))}Q${RIGHT - 90} ${YOKE + 22} ${RIGHT - 26} ${Y0 + 8}Q${RIGHT - 4} ${Y0 + 90} ${RIGHT} ${Y0 + 170}V${HEM}H${X0}V${Y0 + 170}Q${X0 + 4} ${Y0 + 90} ${X0 + 26} ${Y0 + 8}z"/></clipPath>
<clipPath id="arm"><path d="${sleeveShape}"/></clipPath><clipPath id="hem"><path d="M${X0} ${HEM}H${RIGHT}L${RIGHT - 10} ${END - 8}Q${RIGHT - 12} ${END} ${RIGHT - 20} ${END}H${X0 + 20}Q${X0 + 12} ${END} ${X0 + 10} ${END - 8}z"/></clipPath>
</defs>
<g aria-hidden="true">${arm(-1)}${arm(1)}</g>
<g clip-path="url(#body)"><rect x="${X0}" y="${YOKE - 20}" width="${BW}" height="${HEM}" fill="${INSIDE}"/><rect x="${X0}" y="${Y0}" width="${BW}" height="${HEM - Y0}" fill="#d8c69e"/>
<g transform="translate(${X0} ${YOKE})">${yoke}</g>
${Array.from({ length: SLOTS + 1 }, (_, i) => `<g transform="translate(${X0} ${Y0 + i * STEP})">${trim(i)}</g>`).join('')}
${bands.map(b => b.row ? `<rect x="${X0}" y="${b.y}" width="${BW}" height="${BAND + 4}" fill="${INSIDE}"/>` : '').join('')}
${bands.map((b, i) => `<g transform="translate(${X0} ${b.y})"><g class="band" data-at="${i}"${b.row ? ` data-row="${esc(b.row.id)}" data-kind="${b.row.kind}" data-swatch="${b.at}"` : ''}>${b.body}</g></g>`).join('')}
<g transform="translate(${X0} ${YOKE})" pointer-events="none"><rect width="${BW}" height="${HEM - YOKE}" fill="url(#ply)"/><rect y="-20" width="${BW}" height="${HEM - YOKE + 20}" fill="url(#fold)"/></g>
<g aria-hidden="true">${bands.filter(b => b.extras).map(b => `<g transform="translate(${X0} ${b.y})"><g class="bits" data-for="${esc(b.row.id)}">${b.extras}</g></g>`).join('')}</g>
${bands.map((b, i) => b.row ? `<rect class="hit" data-open="${esc(b.row.id)}" x="${X0}" y="${b.y - 13.5}" width="${BW}" height="${STEP}" fill="transparent" tabindex="0" role="button" aria-label="Row ${i + 1}. ${esc(label(b.row))}"><title>${esc(label(b.row))}</title></rect>` : '').join('')}</g>
<g clip-path="url(#hem)" aria-hidden="true"><g transform="translate(${X0} ${HEM})">${ribs(W, 6)}<rect width="${BW}" height="54" fill="url(#ply)"/><rect width="${BW}" height="54" fill="url(#fold)"/></g></g>
<path d="${neck}" fill="none" stroke="#5f111c" stroke-width="27" stroke-linecap="round"/><path d="${neck}" fill="none" stroke="#a92a3b" stroke-width="22" stroke-dasharray="6 4"/>
</svg>`;
}
