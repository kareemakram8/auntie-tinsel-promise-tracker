// Draws one sweater as SVG: five promise rows, with patterned trim between
// them. Same rows in, same sweater out.
import { PICTURES, pictureFor } from './motifs.js';
import { SLOTS } from './store.js';

const W = 56, H = 11, SW = 10, SH = 9, TRIM = 3;      // stitches across, rows of stitches per promise, stitch size, trim height
const BAND = H * SH, STEP = BAND + TRIM * SH;        // one promise, and one promise with its trim
const X0 = 118, YOKE = 63, Y0 = 135;                 // left edge, top of the wool, first promise
const BW = W * SW, RIGHT = X0 + BW, CX = X0 + BW / 2, BOTTOM = Y0 + SLOTS * STEP, HEM = BOTTOM + TRIM * SH, END = HEM + 45, LEFT = -28, WIDE = 852;

// Background, main, accent. Each slot takes the next, so no two rows on a sweater match.
const NICE = [
  ['#12756b', '#fff0d2', '#ffc24b'], ['#f7b538', '#8e1a4b', '#12756b'], ['#ff93ab', '#5b1738', '#fff0d2'],
  ['#2f3f9e', '#fff0d2', '#ff93ab'], ['#fff0d2', '#c8283f', '#12756b'], ['#6a2c70', '#ffd9a0', '#5fdccd'],
];
// Every sweater she starts is a new colourway: base wool, rib, yoke, zigzag trim, and two sleeves that do not match.
const THEMES = [
  { base: '#b9253f', rib: '#8c1931', deep: '#5d1626', yoke: ['#fff0d2', '#ffc24b'], zig: ['#0f4d47', '#ffc24b'], left: ['candy', '#fff0d2'], right: ['check', '#ff93ab'] },
  { base: '#43308a', rib: '#2e1f68', deep: '#251a50', yoke: ['#ff93cb', '#ffcf3f'], zig: ['#1c1345', '#5fdccd'], left: ['wave', '#ff93cb'], right: ['candy', '#5fdccd'] },
  { base: '#0f7f78', rib: '#0a5a58', deep: '#0b4342', yoke: ['#ffe3a3', '#ff8263'], zig: ['#7a1f4b', '#ffe3a3'], left: ['check', '#ffe3a3'], right: ['wave', '#ff8263'] },
  { base: '#dd6426', rib: '#a9431a', deep: '#6b2b18', yoke: ['#fff0d2', '#ffd35a'], zig: ['#6a1c48', '#ffd35a'], left: ['wave', '#fff0d2'], right: ['check', '#8a2358'] },
];
const shade = (hex, k) => '#' + [1, 3, 5].map(i => Math.round(parseInt(hex.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('');
const light = hex => parseInt(hex.slice(1, 3), 16) * .3 + parseInt(hex.slice(3, 5), 16) * .59 + parseInt(hex.slice(5, 7), 16) * .11 > 150;
const UGLY = [
  ['#ff3ea5', '#b6ff00', '#ff7a00', '#00e5ff'], ['#8a2be2', '#c6ff1a', '#ff2d2d', '#ffb3f3'],
  ['#ff8a00', '#00c2b2', '#ff2fd0', '#fff200'], ['#3547ff', '#ff5fb7', '#d4ff3a', '#ff7a00'], ['#ff2d2d', '#00e0a4', '#ffe600', '#b14bff'],
];
// Postponed wool has gone cold; waiting wool is plain cream, so the picture stands out.
const TWINE = { wool: '#8fa3ad', dark: '#5c727e', faint: '#a9bac2' }, CREAM = '#f1e6cd', CREAM2 = '#e6d8b8', GOLD = '#ffcf3f', INSIDE = '#4a1a1f';
const ORNAMENTS = [
  ['...#...', '#..#..#', '.#.#.#.', '..###..', '.#.#.#.', '#..#..#', '...#...'], // snowflake
  ['...#...', '..###..', '.#####.', '..###..', '.#####.', '#######', '...o...'], // tree
  ['.......', '.##.##.', '#######', '#######', '.#####.', '..###..', '...#...'], // heart
  ['...#...', '..#.#..', '.#.o.#.', '#.ooo.#', '.#.o.#.', '..#.#..', '...#...'], // diamond
  ['...#...', '..###..', '#######', '.#####.', '.#####.', '##...##', '.......'], // star
];
// Small fillers, so the promise's own picture is always the biggest thing on its row.
const SMALL = [
  ['.....', '..#..', '.###.', '#####', '.###.', '..#..', '.....'], ['.....', '#.#.#', '.###.', '#####', '.###.', '#.#.#', '.....'],
  ['.....', '..#..', '.#.#.', '#.o.#', '.#.#.', '..#..', '.....'], ['.....', '.#.#.', '#####', '#####', '.###.', '..#..', '.....'],
];
// P is the promise's own picture, x a filler. Five of these sit across a row.
const LAYOUTS = ['PxPxP', 'PPxPP'];
const MAYBE = ['.....', '.##..', '#..#.', '...#.', '..#..', '.....', '..#..'];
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
const TOP = 2;                                        // stitches above the picture
const inMotif = (m, x, y) => m[y - TOP]?.[x] ?? '.';
// Column inside one of the five panels. The odd stitch out is split between the edges.
const panel = x => ({ at: Math.floor(x / 11), col: x % 11 - 1 });

// Where the googly eyes and pom-poms sit when there is no AGAIN to work around.
const spotsFor = flip => flip ? [18, 150, 304, 462, 532] : [24, 78, 240, 286, 424];
// The golden needle a waiting row hangs from. With loops, it is holding live stitches.
function needle(live) {
  const loops = live ? Array.from({ length: W / 2 }, (_, i) => `<path d="M${i * 20 + 4} 14c-4-19 16-19 12 0"/>`).join('') : '';
  return `<g><path d="M-4 5H${BW - 16}" stroke="#7a4b12" stroke-width="9"/><path d="M-4 4H${BW - 16}" stroke="#e8b44c" stroke-width="6.5"/><path d="M-4 2.500H${BW - 16}" stroke="#fff" stroke-opacity=".5" stroke-width="1.5"/><g fill="none" stroke="${CREAM}" stroke-width="4" stroke-linecap="round">${loops}</g><circle cx="${BW - 14}" cy="5" r="10" fill="#b3263a" stroke="#6b101f" stroke-width="2"/></g>`;
}

export function band(row, slot = row.slot ?? 0) {
  let swatchAt = 0;                                   // where to cut a small swatch so it shows the promise's picture
  const r = rng(row.seed), pick = a => a[Math.floor(r() * a.length)], g = [], extras = [], m = motif(row);
  const nice = NICE[(slot + (row.sweater ?? 0)) % NICE.length], layout = LAYOUTS[(slot + row.seed) % LAYOUTS.length], small = SMALL[(row.seed + slot) % SMALL.length];
  const each = fn => { for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const c = fn(x, y); if (c) g.push([x, y, c]); } };
  // What sits at this stitch when panels alternate between the picture and a filler.
  const across = (x, y, plan, fill) => { const { at, col } = panel(x); return plan[at] === 'P' ? inMotif(m, col, y) : plan[at] ? fill[y - TOP]?.[col - 2] ?? '.' : '.'; };

  if (row.kind === 'kept') {
    const [bg, a, b] = nice, streak = row.streak > 2;
    each((x, y) => {
      if (y === 0 || y === H - 1) return GOLD;
      if (y === 1 || y === H - 2) return x % 2 ? GOLD : bg;
      const ch = across(x, y, layout, small), own = layout[panel(x).at] === 'P';
      if (ch !== '.') return ch === 'o' ? b : own ? a : b;
      return own && x % 11 && y > TOP && across(x - 1, y - 1, layout, small) !== '.' ? shade(bg, .62) : bg;  // pop-art shadow
    });
    if (streak) for (let i = 0; i < 6; i++) extras.push(star(i * 110 + (i === 0 ? 14 : i === 5 ? -4 : 0), 50, i % 5 ? 1 : .8));
    for (let i = 0; i < Math.min(row.slips || 0, 4); i++) extras.push(thread(60 + r() * 440, 62, r)); // it was postponed first
  } else if (row.kind === 'pending') {
    // On the needle: plain wool, and the picture of what it will be.
    each((x, y) => {
      if (y === 0) return null;
      const ch = across(x, y, 'PxPxP', MAYBE), own = panel(x).at % 2 === 0;
      if (ch !== '.') return !own ? '#c9a45c' : ch === 'o' ? '#e08a1e' : light(nice[0]) ? nice[1] : nice[0];
      if (own && x % 11 && y > TOP && across(x - 1, y - 1, 'PxPxP', MAYBE) !== '.') return '#cdb98f';
      return y === 1 ? CREAM2 : (x + y * 3) % 11 ? CREAM : CREAM2;
    });
    extras.push(needle(true));
  } else if (row.kind === 'excuse') {
    // It starts well, then she runs out of patience: the wool gives up halfway.
    const ends = Array.from({ length: H }, (_, y) => 30 + Math.abs(y - 5) * 1.6 + r() * 4);
    each((x, y) => {
      if (x > ends[y] + 9 || (x > ends[y] && r() < (x - ends[y]) / 9)) return null;
      const ch = across(x, y, 'PxP..', SMALL[0]);
      return ch === '#' ? panel(x).at % 2 ? TWINE.dark : CREAM : ch === 'o' ? '#d9705f' : y === 0 || y === H - 1 ? TWINE.dark : (x + y) % 9 ? TWINE.wool : TWINE.faint;
    });
    // Every stitch that let go is still attached to something.
    for (let y = 1; y < H; y += 2) { const x = ends[y] * SW + 60, d = 22 + r() * 26; extras.push(`<g><path d="M${x} ${y * SH + 6}q${d} ${r() * 26 - 13} ${d * 2} 0t${d * 1.6} ${r() * 20 - 6}" fill="none" stroke="${y % 4 === 1 ? TWINE.wool : TWINE.faint}" stroke-width="5" stroke-linecap="round"/></g>`); }
    for (let i = 0; i < Math.min(3 + (row.slips || 1), 8); i++) extras.push(thread(410 + r() * 130, 40 + r() * 30, r, i % 2 ? TWINE.faint : TWINE.wool));
  } else {
    const again = Number(row.again) || 0, pal = UGLY[(slot + (row.sweater ?? 0) + (row.seed % 2)) % UGLY.length], style = Math.floor(r() * 3);
    const word = again ? ['A', 'G', 'A', 'I', 'N', ...'!'.repeat(Math.min(again - 1, 3))] : [], wide = word.reduce((n, c) => n + LETTERS[c][0].length + 1, -1), from = Math.round((W - wide) / 2);
    const text = [0, 1, 2, 3, 4].map(y => word.map(c => LETTERS[c][y]).join('.'));
    each((x, y) => {
      if (again && x >= from - 2 && x < from + wide + 2 && y > 1 && y < 9) return text[y - 3]?.[x - from] === '#' ? '#fff' : '#1a1210';
      if (r() < 0.025) return pick(pal);
      if (r() < 0.012) return '#241a17';               // dropped stitch
      return style === 0 ? pal[(x >> 2) % 2] : style === 1 ? pal[Math.floor((x + y * 2) / 5) % 3] : pal[(((x >> 2) + (y >> 1)) % 2) * 2];
    });
    // The thing you did not do, crooked but always recognisable.
    const crooked = (x, turn, k) => `<g transform="translate(${x} ${49 - 32 * k}) rotate(${turn} ${45 * k} ${32 * k}) scale(${k})"><g stroke="#1a1210" stroke-width="7" stroke-linejoin="round" fill="#1a1210">${blocks(m)}</g><g fill="#fff">${blocks(m)}</g>${art(m, ch => ch === 'o' ? pal[1] === '#b6ff00' || pal[1] === '#c6ff1a' ? '#ff2d2d' : pal[1] : '#fff')}</g>`;
    const tilt = () => (r() < .5 ? -1 : 1) * Math.round(14 + r() * 14);
    if (again) { extras.push(crooked(7, tilt(), 1.08), crooked(BW - 104, tilt(), 1.08)); } else {
      const flip = r() < .5; swatchAt = flip ? 34 : 308;
      const dx = flip ? 342 : 124, turn = Math.round(r() * 36 - 18);
      extras.push(crooked(flip ? 34 : 308, tilt(), 1.12), crooked(flip ? 166 : 440, tilt(), 1.12));
      extras.push(`<g transform="translate(${dx} 12) rotate(${turn} 45 36)"><g stroke="#ffe9c9" stroke-width="7" stroke-linejoin="round" fill="#ffe9c9">${blocks(DEER)}</g><g fill="#5a2d0c">${blocks(DEER)}</g>${art(DEER, ch => ch === 'o' ? '#fff' : '#5a2d0c')}<circle cx="45" cy="56" r="8.5" fill="#ff1f1f" class="blink"/></g>`);
    }
    // More of everything each time it happens again.
    const spots = again ? [124, BW - 122, 112, BW - 110] : spotsFor(swatchAt === 34);
    spots.slice(0, again ? 1 + again : 5).forEach((x, i) => extras.push(i % 2 && !again ? pom(x, 22 + r() * 54, pick(pal)) : eye(x, 20 + r() * 56, r, again ? 1 + Math.min(again, 4) * .08 : 1)));
    if (again > 1) for (let i = 0; i < 14; i++) extras.push(`<path d="M${20 + i * 40} 88l${r() * 16 - 8} 26" stroke="${pal[i % 4]}" stroke-width="5" stroke-linecap="round"/>`);
    let wire = 'M0 92', bulbs = '';
    for (let i = 0; i < 14; i++) { const x = 20 + i * 40; wire += `Q${x} 108 ${x + 20} 92`; bulbs += `<ellipse cx="${x}" cy="103" rx="5" ry="8" fill="${pal[i % pal.length]}" stroke="#222" stroke-width=".8" class="blink" style="animation-delay:${(i % 4) * -0.35}s"/>`; }
    extras.push(`<g><path d="${wire}" fill="none" stroke="#174a25" stroke-width="3"/>${bulbs}</g>`);
  }
  return { grid: g, extras: extras.join(''), at: swatchAt };
}

// Empty places are bare backing with a chalk line. Only the next one is on the needle.
const CHALK = Array.from({ length: 14 }, (_, i) => `M${i * 40 + 10} ${BAND / 2}h20`).join('');
const rest = t => `<rect width="${BW}" height="${BAND}" fill="${t.deep}"/><path d="${CHALK}" stroke="#fff" stroke-opacity=".28" stroke-width="3" stroke-linecap="round"/>`;
const next = (() => {
  const g = []; for (let y = 6; y < H; y++) for (let x = 0; x < W; x++) g.push([x, y, (x + y * 3) % 11 ? CREAM : CREAM2]);
  const wool = stitches(g); return t => `<rect width="${BW}" height="${BAND}" fill="${t.deep}"/>${wool}<g transform="translate(0 44)">${needle(true)}</g>`;
})();
// Trim: one zigzag between rows, so each promise reads as its own.
function trim(t, worked) { const g = [], [a, b] = worked ? t.zig : [shade(t.base, .72), shade(t.base, .95)]; for (let y = 0; y < TRIM; y++) for (let x = 0; x < W; x++) g.push([x, y, Math.abs((x % 4) - 2) === y ? b : a]); return stitches(g); }
const ribs = (cols, rows, t) => { const g = []; for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) g.push([x, y, x % 3 === 2 ? shade(t.rib, .75) : t.rib]); return stitches(g); };
function yoke(t) {
  const g = [], [a, b] = t.yoke;
  for (let y = 0; y < 8; y++) for (let x = 0; x < W; x++) {
    const c = (x + 28) % 14, d = Math.min(c, 14 - c), burst = (y === 1 && d === 0) || (y === 2 && d < 2) || (y === 3 && d < 4) || (y === 4 && d < 2) || (y === 5 && d === 0) || ((y === 1 || y === 5) && d === 2);
    g.push([x, y, burst ? d === 0 && y === 3 ? b : a : y === 3 && d === 7 ? b : y === 7 && x % 2 ? b : t.base]);
  }
  return stitches(g);
}
// A thick strand of tinsel round the neck. It is her name, after all.
const tinsel = (() => {
  const r = rng(1225), P = [[CX - 96, YOKE - 6], [CX, YOKE + 80], [CX + 96, YOKE - 6]], out = { '#b57f16': '', '#ffcf3f': '', '#fff3bf': '', '#d7e4e8': '' }, keys = Object.keys(out);
  for (let i = 0; i <= 230; i++) {
    const u = i / 230, v = 1 - u, x = v * v * P[0][0] + 2 * v * u * P[1][0] + u * u * P[2][0], y = v * v * P[0][1] + 2 * v * u * P[1][1] + u * u * P[2][1], a = r() * 6.283, l = 9 + r() * 11;
    out[keys[i % 9 === 0 ? 3 : i % 4 === 0 ? 2 : i % 3 === 0 ? 0 : 1]] += `M${(x - Math.cos(a) * l * .4).toFixed(1)} ${(y - Math.sin(a) * l * .4).toFixed(1)}l${(Math.cos(a) * l * 1.4).toFixed(1)} ${(Math.sin(a) * l * 1.4).toFixed(1)}`;
  }
  const baubles = [[.14, '#e23d57'], [.32, '#2bb3a3'], [.5, '#ff93ab'], [.68, '#5a4bd0'], [.86, '#e23d57']].map(([u, c]) => { const v = 1 - u, x = v * v * P[0][0] + 2 * v * u * P[1][0] + u * u * P[2][0], y = v * v * P[0][1] + 2 * v * u * P[1][1] + u * u * P[2][1] + 9; return `<circle cx="${x}" cy="${y}" r="7.5" fill="${c}" stroke="#0003" stroke-width="1.5"/><circle cx="${x - 2.5}" cy="${y - 2.5}" r="2" fill="#fff" fill-opacity=".85"/>`; }).join('');
  return `<path d="M${P[0]}Q${P[1]} ${P[2]}" fill="none" stroke="#8a5f10" stroke-width="17" stroke-linecap="round"/>${keys.map(c => `<path d="${out[c]}" stroke="${c}" stroke-width="2.6" stroke-linecap="round"/>`).join('')}${baubles}`;
})();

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

// Two sleeves that do not match: big, simple shapes, so the rows still win.
const WEAVE = {
  candy: (x, y) => (x + y) % 12 < 5,
  check: (x, y) => (Math.floor(x / 4) + Math.floor(y / 5)) % 2 === 0,
  wave: (x, y) => ((y + Math.round(Math.sin(x / 2.6) * 2.2)) % 10 + 10) % 10 < 4,
};
function sleeve([kind, colour], t) {
  const g = []; for (let y = 0; y < SLOTS * (H + TRIM) - 4; y++) for (let x = 0; x < 20; x++) g.push([x, y, WEAVE[kind](x, y) ? colour : t.base]);
  return stitches(g);
}

export function sweater(rows) {
  const slots = Array(SLOTS).fill(null), n = tally(rows);
  rows.slice(-SLOTS).forEach((r, i) => { slots[r.slot ?? i] = r; });
  const label = r => `${{ kept: 'Kept', broken: 'Broken', excuse: 'Postponed', pending: 'Waiting' }[r.kind]}: ${r.text}${r.note ? ` ("${r.note}")` : ''}, ${r.day}`;
  const at = i => Y0 + TRIM * SH + i * STEP, SL = 55 * SH, free = slots.indexOf(null), t = THEMES[(rows[0]?.sweater ?? 0) % THEMES.length];
  const bands = slots.map((row, i) => { const b = row && band({ ...row }, i); return { row, y: at(i), body: b ? stitches(b.grid) : i === free ? next(t) : rest(t), extras: b ? b.extras : '', at: b?.at }; });
  const sleeveShape = `M-96 26Q-84-14-34-22L44-6 62 90 40 ${SL}H-74z`;
  const arm = side => `<g transform="translate(${side < 0 ? X0 + 36 : RIGHT - 36} ${Y0 - 4}) scale(${side < 0 ? 1 : -1} 1) rotate(11)"><path d="${sleeveShape}" fill="none" stroke="${INK}" stroke-width="10" stroke-linejoin="round"/><g clip-path="url(#arm)"><rect x="-110" y="-40" width="220" height="${SL + 80}" fill="${INSIDE}"/><g transform="translate(-100 -20)">${sleeve(side < 0 ? t.left : t.right, t)}<rect width="200" height="${SL + 20}" fill="url(#ply)"/></g><rect x="-110" y="-40" width="190" height="${SL + 60}" fill="url(#fold)"/></g>
<g transform="translate(-79 ${SL - 6})"><path d="M0 6Q0 0 6 0H118Q124 0 124 6L118 46Q117 52 111 52H13Q7 52 6 46z" fill="${t.rib}" stroke="${INK}" stroke-width="5"/>${Array.from({ length: 11 }, (_, i) => `<path d="M${12 + i * 10} 3v46" stroke="${shade(t.rib, .65)}" stroke-width="3.5" stroke-linecap="round"/>`).join('')}</g></g>`;
  const neck = `M${CX - 92} ${YOKE - 3}Q${CX} ${YOKE + 74} ${CX + 92} ${YOKE - 3}`;
  const shape = `M${X0 + 26} ${Y0 + 8}Q${X0 + 90} ${YOKE + 22} ${CX - 92} ${YOKE - 6}${neck.slice(neck.indexOf('Q'))}Q${RIGHT - 90} ${YOKE + 22} ${RIGHT - 26} ${Y0 + 8}Q${RIGHT - 4} ${Y0 + 90} ${RIGHT} ${Y0 + 170}V${HEM}H${X0}V${Y0 + 170}Q${X0 + 4} ${Y0 + 90} ${X0 + 26} ${Y0 + 8}z`, INK = '#1c1440';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${LEFT} 34 ${WIDE} ${END - 14}" role="group" aria-label="Your sweater: ${n.kept} kept, ${n.broken} broken, ${n.excuse} postponed, ${n.pending} waiting, ${SLOTS - slots.filter(Boolean).length} empty">
<style>.blink{animation:bl 1.4s steps(2,jump-none) infinite}@keyframes bl{from{opacity:1}to{opacity:.35}}@media (prefers-reduced-motion:reduce){.blink{animation:none}}</style>
<defs>
<pattern id="ply" width="10" height="9" patternUnits="userSpaceOnUse"><path d="M.9 2.2L4 5.3M.9 5.2L4 8.3M9.1 2.2L6 5.3M9.1 5.2L6 8.3" stroke="#fff" stroke-opacity=".3" stroke-width=".9" stroke-linecap="round"/><path d="M5 0V9M0 0V9M10 0V9" stroke="#000" stroke-opacity=".2" stroke-width="1.1"/></pattern>
<linearGradient id="fold"><stop offset="0" stop-color="#000" stop-opacity=".3"/><stop offset=".12" stop-color="#000" stop-opacity=".04"/><stop offset=".3" stop-color="#fff" stop-opacity=".07"/><stop offset=".55" stop-color="#000" stop-opacity=".05"/><stop offset=".72" stop-color="#fff" stop-opacity=".06"/><stop offset=".88" stop-color="#000" stop-opacity=".05"/><stop offset="1" stop-color="#000" stop-opacity=".3"/></linearGradient>
<clipPath id="body"><path d="${shape}"/></clipPath>
<clipPath id="arm"><path d="${sleeveShape}"/></clipPath><clipPath id="hem"><path d="M${X0} ${HEM}H${RIGHT}L${RIGHT - 10} ${END - 8}Q${RIGHT - 12} ${END} ${RIGHT - 20} ${END}H${X0 + 20}Q${X0 + 12} ${END} ${X0 + 10} ${END - 8}z"/></clipPath>
</defs>
<g aria-hidden="true">${arm(-1)}${arm(1)}</g>
<path d="${shape}M${X0} ${HEM - 4}H${RIGHT}L${RIGHT - 10} ${END - 8}Q${RIGHT - 12} ${END} ${RIGHT - 20} ${END}H${X0 + 20}Q${X0 + 12} ${END} ${X0 + 10} ${END - 8}z" fill="none" stroke="${INK}" stroke-width="10" stroke-linejoin="round" aria-hidden="true"/>
<g clip-path="url(#body)"><rect x="${X0}" y="${YOKE - 20}" width="${BW}" height="${HEM}" fill="${INSIDE}"/><rect x="${X0}" y="${Y0}" width="${BW}" height="${HEM - Y0}" fill="${t.deep}"/>
<g transform="translate(${X0} ${YOKE})">${yoke(t)}</g>
${Array.from({ length: SLOTS + 1 }, (_, i) => `<g transform="translate(${X0} ${Y0 + i * STEP})">${trim(t, Boolean(slots[i] || slots[i - 1]) || i === SLOTS || !i)}</g>`).join('')}
${bands.map(b => b.row ? `<rect x="${X0}" y="${b.y}" width="${BW}" height="${BAND + 4}" fill="${INSIDE}"/>` : '').join('')}
${bands.map((b, i) => `<g transform="translate(${X0} ${b.y})"><g class="band" data-at="${i}"${b.row ? ` data-row="${esc(b.row.id)}" data-kind="${b.row.kind}" data-swatch="${b.at}"` : ''}>${b.body}</g></g>`).join('')}
<g transform="translate(${X0} ${YOKE})" pointer-events="none"><rect width="${BW}" height="${HEM - YOKE}" fill="url(#ply)"/><rect y="-20" width="${BW}" height="${HEM - YOKE + 20}" fill="url(#fold)"/></g>
<g aria-hidden="true">${bands.filter(b => b.extras).map(b => `<g transform="translate(${X0} ${b.y})"><g class="bits" data-for="${esc(b.row.id)}">${b.extras}</g></g>`).join('')}</g>
${bands.map((b, i) => b.row ? `<rect class="hit" data-open="${esc(b.row.id)}" x="${X0}" y="${b.y - 13.5}" width="${BW}" height="${STEP}" fill="transparent" tabindex="0" role="button" aria-label="Row ${i + 1}. ${esc(label(b.row))}"><title>${esc(label(b.row))}</title></rect>` : '').join('')}</g>
<g clip-path="url(#hem)" aria-hidden="true"><g transform="translate(${X0} ${HEM})">${ribs(W, 6, t)}<rect width="${BW}" height="54" fill="url(#ply)"/><rect width="${BW}" height="54" fill="url(#fold)"/></g></g>
<g aria-hidden="true">${Array.from({ length: 14 }, (_, i) => `<circle cx="${X0 + 20 + i * 40}" cy="${END + 5}" r="13" fill="${INK}"/><circle cx="${X0 + 20 + i * 40}" cy="${END + 5}" r="10" fill="${[t.yoke[1], t.yoke[0], t.right[1]][i % 3]}" stroke="#fff" stroke-opacity=".45" stroke-width="4" stroke-dasharray="2.500 3.500"/>`).join('')}
<path d="${neck}" fill="none" stroke="${INK}" stroke-width="37" stroke-linecap="round"/><path d="${neck}" fill="none" stroke="${t.rib}" stroke-width="29" stroke-linecap="round"/>${tinsel}</g>
</svg>`;
}
