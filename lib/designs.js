// Six sweaters she could only have made herself. Each has its own wool, weave,
// trim, collar, hem and one thing on the chest that nobody asked for. A design
// only draws: it knows nothing about promises beyond which sweater it is on.
const INK = '#1c1440', line = `stroke="${INK}" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"`;
export const eye = (x, y, r = 12, dx = 0, dy = 3) => `<g><circle cx="${x}" cy="${y}" r="${r}" fill="#fff" stroke="${INK}" stroke-width="${Math.max(1.5, r / 6)}"/><circle cx="${x + dx}" cy="${y + dy}" r="${r / 2}" fill="#111"/></g>`;
let plain = false;                                      // no Santa hats or holly outside Christmas
export const hat = (x, y, turn = -12, k = 1) => plain ? '' : `<g transform="translate(${x} ${y}) rotate(${turn}) scale(${k})"><path d="M-17 0Q-14-26 8-30q16 2 20 18-10-6-14-2l3 14z" fill="#d8344a" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/><rect x="-21" y="-5" width="42" height="11" rx="5.500" fill="#fffaf0" stroke="${INK}" stroke-width="3"/><circle cx="28" cy="-11" r="7" fill="#fffaf0" stroke="${INK}" stroke-width="3"/></g>`;
const pom = (x, y, r, c) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" ${line}/><circle cx="${x}" cy="${y}" r="${r - 5}" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="4" stroke-dasharray="2.500 4"/>`;
const row = (n, x0, step, fn) => Array.from({ length: n }, (_, i) => fn(x0 + i * step, i)).join('');
const star = (x, y, k, c) => `<path transform="translate(${x} ${y}) scale(${k})" d="M0-15L4.4-5 15-4.6 7 2.5 9.6 13 0 7.2-9.6 13-7 2.5-15-4.6-4.4-5z" fill="${c}" stroke="${INK}" stroke-width="${3 / k}" stroke-linejoin="round"/>`;
const heart = (x, y, k, c) => `<path transform="translate(${x} ${y}) scale(${k})" d="M0 16C-26-2-20-20-8-18-2-17 0-10 0-8 0-10 2-17 8-18 20-20 26-2 0 16z" fill="${c}" ${line}/>`;

// Weaves: which colour a stitch takes, or nothing for the base wool.
export const WEAVE = {
  candy: ([a]) => (x, y) => (x + y) % 12 < 5 && a,
  check: ([a]) => (x, y) => (Math.floor(x / 4) + Math.floor(y / 5)) % 2 === 0 && a,
  wave: ([a, b = a]) => (x, y) => { const k = ((y + Math.round(Math.sin(x / 2.6) * 2.2)) % 20 + 20) % 20; return k < 4 ? a : k > 9 && k < 14 && b; },
  dots: list => (x, y) => { const i = Math.floor(x / 6) + Math.floor(y / 7) * 3, u = (x % 6) - 2.5, v = (y % 7) - 3; return u * u + v * v < 4.6 && list[i % list.length]; },
  bolt: ([a, b]) => (x, y) => { const k = (y + Math.abs((x % 8) - 4) * 2) % 18; return k < 4 ? a : k < 6 && b; },
  grid: ([a, b]) => (x, y) => (x % 5 === 0 && y % 6 === 0) ? b : (x % 5 === 0 || y % 6 === 0) && a,
  plaid: ([a, b, c]) => (x, y) => { const u = x % 10, v = y % 12; return u === 4 || v === 5 ? c : u < 3 && v < 4 ? b : (u < 3 || v < 4) && ((x + y) % 2 ? a : false); },
  stripes: list => (x, y) => list[Math.floor(y / 4) % list.length],
  argyle: ([a, b, c]) => (x, y) => { const u = Math.abs((x % 10) - 5), v = Math.abs((y % 16) - 8) * .62, k = u + v; return Math.abs(k - 5) < .5 ? c : k < 5 ? (Math.floor(y / 16) % 2 ? a : b) : false; },
  patch: list => (x, y) => { const i = Math.floor(x / 7), j = Math.floor((y + (i % 2) * 4) / 9); return x % 7 === 0 || (y + (i % 2) * 4) % 9 === 0 ? (x + y) % 2 ? '#fff0d2' : INK : list[(i * 5 + j * 3) % list.length]; },
  upright: ([a, b]) => (x) => x % 6 < 2 ? a : x % 6 === 3 && b,
};

const TINSEL = ['#b57f16', '#ffcf3f', '#fff3bf', '#d7e4e8'];
export const DESIGNS = [
  { name: 'The Reindeer Disaster', base: '#8a4f2b', rib: '#5c2f18', deep: '#4a2414', cuff: '#2a1a14',
    nice: [['#b9253f', '#fff0d2', '#ffc24b'], ['#12756b', '#fff0d2', '#ff9a7a'], ['#fff0d2', '#b9253f', '#12756b'], ['#f2a93b', '#5c2f18', '#b9253f'], ['#27406b', '#fff0d2', '#ffc24b']],
    left: WEAVE.candy(['#fff0d2']), right: WEAVE.dots(['#ffc24b', '#fff0d2', '#e0564a']), leftBase: '#b9253f',
    yoke: (x, y) => { const c = (x + 4) % 9; return y > 9 ? (x + y) % 2 && '#fff0d2' : (y === 3 || y === 7) && c === 4 ? '#fff0d2' : y === 5 && c > 2 && c < 6 ? '#ffc24b' : (y === 4 || y === 6) && (c === 3 || c === 5) && '#fff0d2'; },
    trim: ['#b9253f', '#fff0d2'], trimAt: (x, y) => Math.abs((x % 4) - 2) === y,
    back: `<g fill="#c99255" ${line}>${[-1, 1].map(s => `<path transform="translate(398 0) scale(${s} 1)" d="M150 118Q196 104 222 62q4-16 16-18 10 4 4 20l-8 18q26-2 38-24 6-12 16-8 8 8-2 22-14 24-46 28-6 18-34 34-30 16-52 4z"/>`).join('')}</g>`,
    chest: `${eye(330, 122, 21, 5, 5)}${eye(466, 122, 21, -6, 6)}<ellipse cx="398" cy="141" rx="52" ry="25" fill="#c99255" ${line}/><path d="M372 153q26 14 52 0" fill="none" ${line}/><g class="blink">${pom(398, 134, 19, '#ff2b2b')}</g><path d="M244 128q-34-24-52 6 28 22 52-6zM552 128q34-24 52 6-28 22-52-6z" fill="#a8663a" ${line}/>`,
    collar: 'tinsel', bits: () => '', hem: end => row(8, 146, 72, (x, i) => `<g><path d="M${x} ${end - 6}v12" ${line}/><path d="M${x - 15} ${end + 26}q0-22 15-22t15 22z" fill="${i % 2 ? '#ffcf3f' : '#f2a93b'}" ${line}/><circle cx="${x}" cy="${end + 26}" r="4.500" fill="${INK}"/></g>`) },

  { name: 'Neon Nightmare', base: '#231a4d', rib: '#120d2b', deep: '#171038', cuff: '#c6ff1a',
    nice: [['#43308a', '#fff0d2', '#5ff2e0'], ['#0f6f86', '#fff0d2', '#ffd84a'], ['#a1267e', '#fff0d2', '#c6ff1a'], ['#ff7a59', '#231a4d', '#fff0d2'], ['#2d2a78', '#ff93cb', '#ffd84a']],
    left: WEAVE.bolt(['#ff3ea5', '#ffe600']), right: WEAVE.grid(['#00c8e0', '#c6ff1a']),
    yoke: (x, y) => { const d = Math.hypot((x - 27.5) * .62, y - 12); return d < 11.500 ? (y % 3 === 0 && y > 3 ? false : ['#ffe600', '#ff9a3d', '#ff5f8f', '#ff3ea5'][Math.min(3, Math.floor(y / 3))]) : (x % 7 === 0 || y % 4 === 3) && '#00c8e0'; },
    trim: ['#120d2b', '#c6ff1a'], trimAt: (x, y) => y >= [2, 1, 0, 1, 2, 1, 2, 0][x % 8], trimMix: ['#c6ff1a', '#ff3ea5', '#00e5ff', '#ffe600'],
    back: '', chest: `<g transform="translate(398 134) scale(1.15)"><path d="M-74-19h148l-9 33q-26 14-53-7-12-11-24 0-27 21-53 7z" fill="#0b0b14" ${line}/><path d="M-60-10l22 18M-44-12l22 18M22-10l22 18M38-12l22 18" stroke="#00e5ff" stroke-width="5" stroke-linecap="round"/></g>`,
    collar: 'bulbs', bits: () => '', hem: end => row(28, 130, 20, (x, i) => `<path d="M${x} ${end - 4}q${i % 2 ? 7 : -7} 16 0 ${26 + (i * 7) % 12}" fill="none" stroke="${INK}" stroke-width="10" stroke-linecap="round"/><path d="M${x} ${end - 4}q${i % 2 ? 7 : -7} 16 0 ${26 + (i * 7) % 12}" fill="none" stroke="${['#ff3ea5', '#c6ff1a', '#00e5ff', '#ffe600'][i % 4]}" stroke-width="6" stroke-linecap="round"/>`) },

  { name: 'The Gingerbread Incident', base: '#b8713a', rib: '#fff3df', deep: '#6e3d1c', cuff: '#ff93ab',
    nice: [['#d8344a', '#fff3df', '#ffd35a'], ['#fff3df', '#8a4a20', '#d8344a'], ['#5fbfae', '#fff3df', '#8a1f45'], ['#ff93ab', '#6e2440', '#fff3df'], ['#7a3f1c', '#fff3df', '#ff93ab']],
    left: WEAVE.candy(['#d8344a']), right: WEAVE.dots(['#ff93ab', '#5fdccd', '#ffd35a', '#c08bff']), leftBase: '#fff3df',
    yoke: (x, y) => { const drip = [5, 7, 8, 7, 5, 4, 6, 9, 10, 9, 6, 4][x % 12]; return y < drip ? '#fff3df' : y === drip ? '#e8cfae' : (x * 7 + y * 5) % 23 === 0 && ['#d8344a', '#5fdccd', '#ffd35a'][(x + y) % 3]; },
    trim: ['#8a4a20', '#fff3df'], trimAt: (x, y) => y === [1, 0, 0, 1, 2, 2][x % 6], dot: '#d8344a',
    back: '', chest: `<g transform="translate(398 134) rotate(-7) scale(.86)"><path d="M0-44c17 0 26 12 24 27 14-3 34-9 40 1 5 11-10 17-29 21 3 14 14 24 6 32-12 9-25-6-41-6s-29 15-41 6c-8-8 3-18 6-32-19-4-34-10-29-21 6-10 26-4 40-1C-26-32-17-44 0-44z" fill="#c9803f" ${line}/><path d="M9-47q2 8 9 7 1 8 9 9l4-20z" fill="#fff3df" ${line}/><path d="M-46-10q8 5 14 0M32-8q7 5 14 0M-28 30q7 4 11-3M17 27q5 6 11 2" stroke="#fff3df" stroke-width="4.500" fill="none" stroke-linecap="round"/><circle cy="4" r="4.500" fill="#d8344a"/><circle cy="17" r="4.500" fill="#5fdccd"/></g>${eye(387, 113, 7.5, 0, 2)}${eye(402, 111, 7.5, 1, 2)}<ellipse cx="396" cy="125" rx="5" ry="6" fill="${INK}"/>${[[210, 142, '#c08bff'], [262, 118, '#5fdccd'], [540, 120, '#ff93ab'], [594, 144, '#ffd35a']].map(([x, y, c]) => `<path d="M${x - 17} ${y + 13}q0-32 17-32t17 32z" fill="${c}" ${line}/><path d="M${x - 7} ${y + 2}q0-10 6-12" stroke="#fff" stroke-width="4" fill="none" stroke-linecap="round"/>`).join('')}`,
    collar: 'icing', bits: () => '', hem: end => row(9, 142, 64, (x, i) => pom(x, end + 8, 17, ['#d8344a', '#fff3df', '#5fdccd'][i % 3]) + `<path d="M${x - 8} ${end + 3}q8 12 16 0M${x - 5} ${end + 14}q6-10 11 0" stroke="${i % 3 === 1 ? '#d8344a' : '#fff'}" stroke-width="3.500" fill="none"/>`) },

  { name: 'The Christmas Explosion', base: '#17774a', rib: '#b9253f', deep: '#0d4a2e', cuff: '#ffc24b',
    nice: [['#b9253f', '#fff0d2', '#ffcf3f'], ['#fff0d2', '#17774a', '#d8344a'], ['#ffcf3f', '#8c1931', '#17774a'], ['#0f4d66', '#fff0d2', '#ff93ab'], ['#e0562f', '#fff0d2', '#ffcf3f']],
    left: WEAVE.plaid(['#b9253f', '#ffcf3f', '#fff0d2']), right: WEAVE.stripes(['#d8344a', '#ffcf3f', '#17774a', '#fff0d2', '#2f6fd0', '#17774a']),
    yoke: (x, y) => { const a = Math.atan2(y - 9, (x - 27.5) * .8), d = Math.hypot((x - 27.5) * .8, y - 9); return d > 5 && Math.floor((a + Math.PI) / (Math.PI / 9)) % 2 ? ['#ffcf3f', '#d8344a', '#fff0d2'][Math.floor(d / 4) % 3] : (x * 11 + y * 7) % 19 === 0 && '#ff93ab'; },
    trim: ['#b9253f', '#fff0d2'], trimAt: (x, y) => (Math.floor(x / 2) + y) % 2 === 0,
    back: `${star(150, 84, 2, '#ffcf3f')}${star(648, 78, 2.3, '#ffcf3f')}${heart(96, 66, 1.1, '#ff93ab')}${star(716, 100, 1.2, '#5fdccd')}`,
    chest: `<path d="M352 150l-30-34M372 126l-16-34M424 126l16-34M446 150l32-32" stroke="#ffcf3f" stroke-width="8" stroke-linecap="round"/><g transform="translate(398 146)"><path d="M-42-6h84v30h-84z" fill="#6a3fb0" ${line}/><path d="M-8-6h16v30h-16z" fill="#ffcf3f"/><path d="M-50-14l92-22 5 17-92 22z" fill="#8a5cd0" ${line}/></g>${star(300, 110, 1.4, '#ffcf3f')}${star(498, 108, 1.5, '#ff93ab')}${pom(262, 140, 15, '#d8344a')}${pom(540, 142, 16, '#2f6fd0')}<g transform="translate(222 122) rotate(-18)"><path d="M-9 30V-8q0-18 17-18t17 18" fill="none" stroke="${INK}" stroke-width="17" stroke-linecap="round"/><path d="M-9 30V-8q0-18 17-18t17 18" fill="none" stroke="#fff" stroke-width="10" stroke-linecap="round"/><path d="M-9 30V-8q0-18 17-18t17 18" fill="none" stroke="#d8344a" stroke-width="10" stroke-dasharray="9 10"/></g><g transform="translate(588 118)">${hat(0, 8, 14, 1.2)}</g>`,
    collar: 'tinsel', bits: s => `<g transform="translate(-44 210)"><path d="M0 0Q-40-34-38-4-36 18 0 0 36 18 38-4 40-34 0 0z" fill="${s ? '#ffcf3f' : '#d8344a'}" ${line}/><circle r="8" fill="#fff0d2" ${line}/></g>`, hem: end => row(10, 140, 57, (x, i) => { const l = 10 + (i * 13) % 18; return `<path d="M${x} ${end - 6}v${l}" ${line}/>${pom(x, end + l + 4, 12.500, ['#d8344a', '#ffcf3f', '#2f6fd0', '#ff93ab'][i % 4])}`; }) },

  { name: "Grandma's Attic", base: '#c77f97', rib: '#7d5a94', deep: '#5e3a56', cuff: '#e8c26a',
    nice: [['#7d5a94', '#fff3df', '#e8c26a'], ['#e8c26a', '#6b3a52', '#fff3df'], ['#6f9a86', '#fff3df', '#8a3a55'], ['#fff3df', '#7d5a94', '#c0563f'], ['#a8485c', '#fff3df', '#e8c26a']],
    left: WEAVE.argyle(['#7d5a94', '#6f9a86', '#fff3df']), right: WEAVE.patch(['#e8c26a', '#6f9a86', '#c0563f', '#7d5a94', '#f0b7c4']),
    yoke: (x, y) => { const u = (x % 11) - 5, v = (y % 6) - 3, d = Math.abs(u) + Math.abs(v); return d === 0 ? '#e8c26a' : d === 2 ? '#fff3df' : d === 4 && u * v !== 0 && '#a8485c'; },
    trim: ['#7d5a94', '#e8c26a'], trimAt: (x, y) => y === [2, 1, 0, 1][x % 4],
    back: '', chest: `<g transform="translate(398 140)"><ellipse rx="44" ry="25" fill="#fff3df" ${line}/><ellipse rx="34" ry="17" fill="#3d6b62" ${line}/><path d="M-13 9V-6l6 5h14l6-5V9q-13 9-26 0z" fill="#eb9a4c" ${line.replace('5', '3')}/><path d="M-6 3h.1M6 3h.1" stroke="${INK}" stroke-width="4" stroke-linecap="round"/></g>${[[238, 126, '#e8c26a'], [292, 144, '#6f9a86'], [520, 122, '#c0563f']].map(([x, y, c]) => `<circle cx="${x}" cy="${y}" r="15" fill="${c}" ${line}/><path d="M${x - 4} ${y - 4}h.1M${x + 4} ${y - 4}h.1M${x - 4} ${y + 4}h.1M${x + 4} ${y + 4}h.1" stroke="${INK}" stroke-width="5" stroke-linecap="round"/>`).join('')}<ellipse cx="576" cy="140" rx="19" ry="14" fill="#2b1a26" stroke="#8a4a62" stroke-width="5" stroke-dasharray="4 5"/><g class="moth" transform="translate(604 114) rotate(18)"><path d="M0 0Q-26-24-24-2-20 12 0 4 20 12 24-2 26-24 0 0z" fill="#f3e6c4" ${line.replace('5', '3.5')}/><path d="M0-4v13" stroke="${INK}" stroke-width="5" stroke-linecap="round"/><circle cx="-13" cy="-4" r="3" fill="#a8485c"/><circle cx="13" cy="-4" r="3" fill="#a8485c"/></g>`,
    collar: 'lace', bits: s => s ? '' : `<ellipse cx="-44" cy="232" rx="34" ry="42" fill="#7a4522" ${line}/><ellipse cx="-44" cy="232" rx="25" ry="33" fill="none" stroke="#e8c26a" stroke-width="3.500" stroke-dasharray="7 6"/>`, hem: end => row(14, 138, 40, x => `<path d="M${x - 20} ${end - 4}q0 34 20 34t20-34z" fill="#fff3df" ${line}/><circle cx="${x}" cy="${end + 13}" r="5" fill="#c77f97"/>`) },

  { name: 'Absolute Nonsense', base: '#6a3fb0', rib: '#ff7a2e', deep: '#3d2070', cuff: '#5fdccd',
    nice: [['#ffd23f', '#5a1f8a', '#e23d57'], ['#0f8f86', '#fff0d2', '#ffb03b'], ['#ff93cb', '#3d2070', '#fff0d2'], ['#fff0d2', '#d2452a', '#0f8f86'], ['#2f55c7', '#fff0d2', '#ff93cb']],
    left: WEAVE.upright(['#ffd23f', '#5fdccd']), right: WEAVE.wave(['#ff93cb', '#c6ff1a']), leftBase: '#d2452a',
    yoke: (x, y) => { const i = Math.floor(x / 8), u = (x % 8) - 3.500, v = ((y + (i % 2) * 5) % 10) - 4; return u * u * .8 + v * v < 8 && ['#ffd23f', '#5fdccd', '#ff93cb', '#ff7a2e', '#c6ff1a'][(i * 3 + Math.floor((y + (i % 2) * 5) / 10)) % 5]; },
    trim: ['#ff7a2e', '#5fdccd'], trimAt: (x, y, i) => [(x + y) % 3 === 0, y === 1, x % 6 < 3, Math.abs((x % 6) - 3) > y, (x * y) % 4 === 1, x % 2 === 0][i % 6],
    back: `<g transform="translate(668 800) rotate(-14)"><path d="M0-34h58q12 0 12 12v44q0 12-12 12H0z" fill="#ffd23f" ${line}/><path d="M18-34v68M38-34v68" stroke="#e23d57" stroke-width="9"/><path d="M58-40h16q8 0 8 8v64q0 8-8 8H58z" fill="#5fdccd" ${line}/></g>`,
    chest: `<g transform="translate(270 132) rotate(-9)"><path d="M-40 2q-8-26 18-28 10-14 30-4 28-4 30 18 12 22-14 28-16 14-34 4-28 6-30-18z" fill="#fff" ${line}/><circle cx="-2" cy="-1" r="15" fill="#ffc21a" ${line.replace('5', '3')}/></g>${eye(262, 126, 6, 1, 1)}${eye(277, 124, 6, -1, 2)}<g transform="translate(528 138) rotate(8)"><path d="M-46 0q30-34 66-4l24-18q-6 20 0 42L20 6q-36 26-66-6z" fill="#ff7a2e" ${line}/><path d="M-10-12q8 12 0 25M4-10q7 10 0 21" stroke="#fff0d2" stroke-width="5" fill="none"/></g>${eye(502, 129, 8, -2, 1)}${hat(512, 108, -20, .8)}`,
    collar: 'bow', bits: s => s ? `<g transform="translate(-46 190)">${eye(0, 0, 25, 7, 7)}</g><g transform="translate(-42 256)">${eye(0, 0, 17, -5, 3)}</g>` : `<g transform="translate(-46 226) rotate(-12)">${heart(0, 0, 1.9, '#5fdccd')}</g>`, hem: end => `<path d="M112 ${end + 4}q286 20 572 0" fill="none" ${line}/>` + row(9, 146, 63, (x, i) => i % 3 === 2 ? pom(x, end + 16, 13, '#ffd23f') : `<g transform="translate(${x - 9} ${end + 3}) rotate(${i % 2 ? 7 : -8})"><path d="M0 0h19v19q14 4 14 12 0 8-9 8H9Q0 39 0 28z" fill="${['#e23d57', '#5fdccd', '#ff93cb', '#c6ff1a'][i % 4]}" ${line.replace('5', '4')}/><path d="M-2 0h23v8H-2z" fill="#fff0d2" ${line.replace('5', '3')}/></g>`) },
];

// One design for each other season she knits for. Chosen by you, never by the calendar.
const crescent = (x, y, k, c = '#ffd35a') => `<path transform="translate(${x} ${y}) scale(${k})" d="M8-26A27 27 0 1 0 8 26 21 21 0 1 1 8-26z" fill="${c}" stroke="${INK}" stroke-width="${5 / k}" stroke-linejoin="round"/>`;
const lantern = (x, y, k, c, glow = '#ffe08a') => `<g transform="translate(${x} ${y}) scale(${k})"><path d="M0-46v-10" fill="none" ${line}/><circle cy="-52" r="6" fill="none" ${line}/><path d="M-18-28Q-14-46 0-46T18-28z" fill="${c}" ${line}/><path d="M-22-28h44l6 20-10 34h-36l-10-34z" fill="${glow}" ${line}/><path d="M-9-28l-3 54M9-28l3 54M-28-8h56" fill="none" stroke="${c}" stroke-width="6"/><path d="M-22-28h44l6 20-10 34h-36l-10-34z" fill="none" ${line}/><path d="M-22 26h44l5 12h-54z" fill="${c}" ${line}/></g>`;
const balloon = (x, y, c, lean = 0) => `<path d="M${x} ${y + 34}q${lean} 26 ${lean / 2} 52" fill="none" stroke="${INK}" stroke-width="4"/><ellipse cx="${x}" cy="${y}" rx="27" ry="33" fill="${c}" ${line}/><path d="M${x - 6} ${y + 40}l6-9 6 9z" fill="${c}" ${line}/><path d="M${x - 13} ${y - 12}q3-9 11-12" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round"/>`;
export const SEASONS = {
  ramadan: { name: 'The Midnight Lantern', base: '#22336b', rib: '#c9962e', deep: '#141f47', cuff: '#1f8a86',
    nice: [['#1f8a86', '#fff0d2', '#ffd35a'], ['#fff0d2', '#22336b', '#c9962e'], ['#7a3b8f', '#fff0d2', '#ffd35a'], ['#c9962e', '#22336b', '#fff0d2'], ['#2d6fa8', '#fff0d2', '#ffd35a']],
    left: WEAVE.argyle(['#1f8a86', '#7a3b8f', '#ffd35a']), right: WEAVE.dots(['#ffd35a', '#fff0d2']),
    yoke: (x, y) => { const u = Math.abs((x % 8) - 4), v = Math.abs((y % 8) - 4); return Math.max(u, v) === 3 || u + v === 4 ? '#c9962e' : u + v < 2 && '#ffd35a'; },
    trim: ['#141f47', '#ffd35a'], trimAt: (x, y) => y >= Math.abs((x % 6) - 3),
    back: `${star(128, 92, 1.5, '#ffd35a')}${star(690, 84, 1.7, '#ffd35a')}`,
    chest: `${crescent(262, 130, 1.05)}${star(286, 124, 1, '#fff0d2')}${lantern(398, 134, .95, '#c9962e')}${lantern(492, 130, .62, '#1f8a86')}${lantern(548, 134, .72, '#7a3b8f')}`,
    collar: 'bulbs', bits: () => '', hem: end => row(10, 140, 57, (x, i) => `<path d="M${x} ${end - 6}v14" ${line}/><circle cx="${x}" cy="${end + 12}" r="8" fill="#ffd35a" ${line}/><path d="M${x - 8} ${end + 22}l-3 18M${x} ${end + 22}v20M${x + 8} ${end + 22}l3 18" stroke="${i % 2 ? '#1f8a86' : '#c9962e'}" stroke-width="5" stroke-linecap="round"/>`) },
  summer: { name: 'The Summer Mistake', base: '#23a6b8', rib: '#ff7a59', deep: '#12606b', cuff: '#ffd23f',
    nice: [['#ff7a59', '#fff6de', '#ffd23f'], ['#fff6de', '#e23d57', '#1f8a55'], ['#ffd23f', '#12606b', '#e23d57'], ['#e2457f', '#fff6de', '#ffd23f'], ['#1f8a55', '#fff6de', '#ffd23f']],
    left: WEAVE.stripes(['#fff6de', '#e23d57', '#fff6de', '#ffd23f']), right: WEAVE.wave(['#fff6de', '#ffd23f']),
    yoke: (x, y) => { const k = (y + Math.round(Math.sin(x / 2.2) * 1.8) + 20) % 6; return k === 0 ? '#fff6de' : k === 1 && '#8fe0e6'; },
    trim: ['#e23d57', '#1f8a55'], trimAt: (x, y) => y === 2, dot: '#1c1440', back: '',
    chest: `<g transform="translate(398 134)">${Array.from({ length: 10 }, (_, i) => `<path transform="rotate(${i * 36})" d="M-7-34L0-54 7-34z" fill="#ff9a3d" ${line}/>`).join('')}<circle r="33" fill="#ffd23f" ${line}/><path d="M-32-9h64l-5 15q-12 8-23-3-4-4-8 0-11 11-23 3z" fill="#0b0b14" ${line}/><path d="M-11 17q11 9 22 0" fill="none" ${line}/></g><g transform="translate(268 134) rotate(-10)"><path d="M-17 4L0 40 17 4z" fill="#e8b44c" ${line}/><circle cx="-10" cy="-4" r="15" fill="#ff93cb" ${line}/><circle cx="10" cy="-4" r="15" fill="#fff6de" ${line}/><circle cy="-20" r="14" fill="#8a4f2b" ${line}/></g><g transform="translate(528 136) rotate(12)"><path d="M-42-16h84q-4 44-42 46t-42-46z" fill="#e23d57" ${line}/><path d="M-42-16q4 44 42 46t42-46" fill="none" stroke="#1f8a55" stroke-width="9"/><path d="M-18-2v7M0 0v8M18-2v7" stroke="${INK}" stroke-width="5" stroke-linecap="round"/></g>`,
    collar: 'bulbs', bits: () => '', hem: end => row(12, 138, 48, (x, i) => `<path d="M${x - 20} ${end - 5}h40l-20 34z" fill="${['#ffd23f', '#e23d57', '#fff6de', '#1f8a55'][i % 4]}" ${line}/>`) },
  birthday: { name: 'The Birthday Incident', base: '#e2598f', rib: '#6a3fb0', deep: '#8a2456', cuff: '#ffd23f',
    nice: [['#6a3fb0', '#fff6de', '#ffd23f'], ['#ffd23f', '#8a2456', '#2f6fd0'], ['#2f8fd0', '#fff6de', '#ffd23f'], ['#fff6de', '#e23d57', '#6a3fb0'], ['#1f9a7a', '#fff6de', '#ff93cb']],
    left: WEAVE.check(['#ffd23f']), right: WEAVE.dots(['#fff6de', '#ffd23f', '#5fdccd', '#6a3fb0']),
    yoke: (x, y) => (x * 13 + y * 7) % 17 === 0 ? '#ffd23f' : (x * 5 + y * 11) % 19 === 0 ? '#5fdccd' : (x * 7 + y * 3) % 23 === 0 && '#fff6de',
    trim: ['#6a3fb0', '#ffd23f'], trimAt: (x, y) => (x + y * 2) % 5 < 2,
    back: `${balloon(120, 74, '#ffd23f', 10)}${balloon(690, 78, '#5fdccd', -12)}`,
    chest: `<g transform="translate(398 146)"><path d="M-52-2h104v34h-104z" fill="#fff6de" ${line}/><path d="M-52-2h104v12q-9 12-17 0-9 14-18 0-8 10-17 0-9 14-18 0-8 11-17 0-9 12-17 0z" fill="#ff93cb" ${line}/>${[-30, 0, 30].map((x, i) => `<path d="M${x} -4v-22" stroke="${['#2f8fd0', '#e23d57', '#1f9a7a'][i]}" stroke-width="9"/><path d="M${x} -28q-8-9 0-18 8 9 0 18z" fill="#ffb03b" ${line.replace('5', '3')}/>`).join('')}</g><g transform="translate(270 134) rotate(-16)"><path d="M-22 28L0-34 22 28q-22 10-44 0z" fill="#2f8fd0" ${line}/><path d="M-14 6l24-9M-19 20l36-12" stroke="#ffd23f" stroke-width="6"/><circle cy="-36" r="9" fill="#ffd23f" ${line}/></g><g transform="translate(532 136) rotate(8)"><path d="M-28-10h56v36h-56z" fill="#1f9a7a" ${line}/><path d="M-6-10H6v36H-6z" fill="#ffd23f"/><path d="M0-11q-26-20-22-2 4 8 22 2 26-20 22-2-4 8-22 2z" fill="#ffd23f" ${line}/></g>`,
    collar: 'icing', bits: () => '', hem: end => row(9, 142, 64, (x, i) => pom(x, end + 10, 16, ['#ffd23f', '#5fdccd', '#6a3fb0'][i % 3])) },
};

// Collars follow the neck: P is its curve, `at` a point along it.
export function collar(kind, P, d, rib, rng) {
  const at = u => { const v = 1 - u; return [0, 1].map(k => v * v * P[0][k] + 2 * v * u * P[1][k] + u * u * P[2][k]); };
  const cord = `<path d="${d}" fill="none" stroke="${INK}" stroke-width="37" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${rib}" stroke-width="29" stroke-linecap="round"/><path d="${d}" fill="none" stroke="#000" stroke-opacity=".22" stroke-width="29" stroke-dasharray="3 7"/>`;
  if (kind === 'tinsel') {
    const out = TINSEL.map(() => '');
    for (let i = 0; i <= 230; i++) { const [x, y] = at(i / 230), a = rng() * 6.283, l = 9 + rng() * 11; out[i % 9 === 0 ? 3 : i % 4 === 0 ? 2 : i % 3 === 0 ? 0 : 1] += `M${(x - Math.cos(a) * l * .4).toFixed(1)} ${(y - Math.sin(a) * l * .4).toFixed(1)}l${(Math.cos(a) * l * 1.4).toFixed(1)} ${(Math.sin(a) * l * 1.4).toFixed(1)}`; }
    return `${cord}<path d="${d}" fill="none" stroke="#8a5f10" stroke-width="17" stroke-linecap="round"/>${out.map((p, i) => `<path d="${p}" stroke="${TINSEL[i]}" stroke-width="2.600" stroke-linecap="round"/>`).join('')}${[.14, .32, .5, .68, .86].map((u, i) => { const [x, y] = at(u); return `<circle cx="${x}" cy="${y + 9}" r="7.500" fill="${['#e23d57', '#2bb3a3', '#ff93ab', '#5a4bd0', '#e23d57'][i]}" stroke="#0004" stroke-width="1.500"/><circle cx="${x - 2.5}" cy="${y + 6.5}" r="2" fill="#fff"/>`; }).join('')}`;
  }
  if (kind === 'bulbs') return `${cord}<path d="${d}" fill="none" stroke="#1fae6a" stroke-width="5"/>${[.04, .16, .28, .4, .52, .64, .76, .88].map((u, i) => { const [x, y] = at(u); return `<g transform="translate(${x} ${y + 4}) rotate(${(u - .5) * -50})"><path d="M-5-4h10v7H-5z" fill="#1c1440"/><ellipse cy="14" rx="9" ry="13" fill="${['#ff3ea5', '#c6ff1a', '#00e5ff', '#ffe600'][i % 4]}" stroke="${INK}" stroke-width="3" class="blink" style="animation-delay:${i % 3 * -.4}s"/></g>`; }).join('')}<path d="M${P[2][0]} ${P[2][1]}q52 16 44 58" fill="none" stroke="#1fae6a" stroke-width="5"/><g transform="translate(${P[2][0] + 44} ${P[2][1] + 58}) rotate(6)"><path d="M-10 0h20v17q-10 8-20 0z" fill="#fff0d2" ${line.replace('5', '3.5')}/><path d="M-5 22v9M5 22v9" stroke="${INK}" stroke-width="4"/></g>`;
  if (kind === 'icing') return `${cord}${Array.from({ length: 15 }, (_, i) => { const [x, y] = at(i / 14); return `<circle cx="${x}" cy="${y}" r="14.500" fill="#fffaf0" stroke="${INK}" stroke-width="4"/>`; }).join('')}${Array.from({ length: 15 }, (_, i) => { const [x, y] = at(i / 14); return `<path d="M${x - 7} ${y + 1}q7-11 12-2-2 8-7 4" fill="none" stroke="#e6cdb0" stroke-width="3.500" stroke-linecap="round"/>${i % 2 ? `<circle cx="${x + 3}" cy="${y - 6}" r="4" fill="${['#d8344a', '#5fdccd', '#ffd35a'][i % 3]}"/>` : ''}`; }).join('')}`;
  if (kind === 'lace') { const lobe = s => `<path transform="translate(398 0) scale(${s} 1)" d="M4 92Q74 84 100 56q26 8 38 26-6 38-40 52-10 6-20 0-8 8-20 2-10 6-20-2-12 2-18-8-14-4-20-26z" fill="#fff8e6" ${line}/><path transform="translate(398 0) scale(${s} 1)" d="M16 104q60-4 92-34" fill="none" stroke="#c77f97" stroke-width="4" stroke-dasharray="2 9" stroke-linecap="round"/>`; return `${cord}${lobe(-1)}${lobe(1)}<circle cx="398" cy="96" r="9" fill="#e8c26a" ${line.replace('5', '3.5')}/>`; }
  return `${cord}<g transform="translate(398 88) scale(.86)"><path d="M0 0Q-70-46-78-22-84 18-72 34-50 34 0 0 50 34 72 34 84 18 78-22 70-46 0 0z" fill="#ffd23f" ${line}/>${[[-56, -14], [-60, 14], [-34, 2], [56, -14], [60, 14], [34, 2]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="6.500" fill="#e23d57"/>`).join('')}<rect x="-14" y="-15" width="28" height="30" rx="9" fill="#e23d57" ${line}/></g>`;
}

// Each picture gets dressed up. Coordinates are the picture's own 90 by 63 box.
const grin = (x, y, w = 12, up = 1) => `<path d="M${x - w / 2} ${y}q${w / 2} ${8 * up} ${w} 0" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>`;
const antlers = (x, y) => plain ? '' : `<path d="M${x} ${y}q-4-10-13-12M${x - 6} ${y - 8}q0-7-3-10M${x + 8} ${y}q4-10 13-12M${x + 14} ${y - 8}q0-7 3-10" fill="none" stroke="${INK}" stroke-width="7" stroke-linecap="round"/><path d="M${x} ${y}q-4-10-13-12M${x - 6} ${y - 8}q0-7-3-10M${x + 8} ${y}q4-10 13-12M${x + 14} ${y - 8}q0-7 3-10" fill="none" stroke="#c99255" stroke-width="3.500" stroke-linecap="round"/>`;
const holly = (x, y) => plain ? '' : `<g stroke="${INK}" stroke-width="2.500"><path d="M${x} ${y}q-18-10-22 2 10 10 22-2zM${x} ${y}q18-10 22 2-10 10-22-2z" fill="#1f8a55"/><circle cx="${x - 2}" cy="${y + 1}" r="4.500" fill="#e23d57"/><circle cx="${x + 5}" cy="${y + 4}" r="4.500" fill="#e23d57"/></g>`;
const DRESS = {
  shoe: sad => antlers(14, 4) + eye(14, 22, 6, 1, 1) + eye(27, 24, 6, 1, 1) + `<circle cx="84" cy="49" r="7" fill="#ff2b2b" stroke="${INK}" stroke-width="2.500"/>`,
  phone: sad => eye(35, 38, 8, 1, 2) + eye(55, 38, 8, -1, 2) + grin(45, sad ? 56 : 51, 14, sad ? -1 : 1),
  book: sad => holly(45, 2) + eye(24, 26, 7, 1, 2) + eye(66, 26, 7, -1, 2) + grin(45, sad ? 47 : 42, 16, sad ? -1 : 1),
  dumbbell: sad => hat(18, 5, -10, .85) + eye(12, 26, 6, 1, 1) + eye(25, 26, 6, 1, 1) + grin(18, sad ? 44 : 39, 11, sad ? -1 : 1),
  pencil: sad => hat(76, 4, 28, .72) + eye(56, 24, 6.5, -1, 1) + eye(68, 28, 6.5, -1, 1) + grin(54, sad ? 42 : 38, 11, sad ? -1 : 1),
  house: sad => hat(45, 6, 8, .8) + eye(34, 34, 6.5, 1, 1) + eye(56, 34, 6.5, -1, 1),
  moon: sad => hat(48, 6, -14, .85) + `<path d="M32 30q5 5 10 0" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>`,
  water_drop: sad => hat(46, 7, 10, .7) + eye(37, 37, 6.5, 1, 1) + eye(53, 37, 6.5, -1, 1) + grin(45, sad ? 54 : 49, 11, sad ? -1 : 1),
  pot: sad => hat(45, 8, -8, .8) + eye(35, 34, 7, 1, 2) + eye(55, 34, 7, -1, 2) + grin(45, sad ? 53 : 48, 13, sad ? -1 : 1),
  gift: sad => eye(27, 30, 6.5, 1, 1) + eye(63, 30, 6.5, -1, 1) + holly(45, 9),
  music: sad => hat(60, 5, 12, .75) + eye(20, 45, 6, 0, 1) + eye(62, 45, 6, 0, 1),
  paw: sad => hat(45, 10, 0, .7), briefcase: sad => hat(45, 5, -10, .75) + eye(28, 38, 6.5, 1, 1) + eye(62, 38, 6.5, -1, 1),
  graduation_cap: sad => eye(36, 34, 6.5, 1, 1) + eye(54, 34, 6.5, -1, 1),
};
const dressed = (picture, sad) => (DRESS[picture] || (s => hat(45, 4, -10, .8) + eye(37, 30, 6.5, 1, 1) + eye(53, 30, 6.5, -1, 1)))(sad);
export const dress = (picture, sad, style = '') => { plain = Boolean(SEASONS[style]); try { return dressed(picture, sad); } finally { plain = false; } };

// A finished sweater gets a name. Same rows, same name.
const TITLES = [
  [0, ['The Suspiciously Perfect One', "Marjorie's Envy", 'Too Good for the Vicar']], [1, ['The Respectable Disaster', 'Mostly Harmless, Slightly Itchy', 'Nearly Christmas Card Material']],
  [40, ['Regrets, With Sleeves', 'The Half-Baked Fruitcake', 'Business in Front, Chaos at the Hem']], [70, ['The Dinner Party Incident', 'Do Not Wash With Others', 'Approach With Sunglasses']],
  [100, ['Banned From the Nativity', 'The One We Do Not Discuss', 'Evidence Item Number Five']],
];
const AGAINS = ['The Same Old Excuse, Now in Wool', 'Fool Me Twice, Knit Me Once', 'Here We Go Again'];
export function titleFor(rows, ugly) {
  const n = [...rows].sort((a, b) => a.slot - b.slot).reduce((h, r) => (h * 31 + r.seed) % 1000003, 7);
  const list = rows.some(r => Number(r.again) > 1) ? AGAINS : TITLES.findLast(([from]) => ugly >= from)[1];
  return list[n % list.length];
}
