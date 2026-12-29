// Little pictures she knits for what a promise is about. '#' is the main
// colour, 'o' the accent. All are 9 stitches wide and 7 tall.
export const PICTURES = {
  shoe: ['.........', '###......', '####.....', '#####....', '###o####.', '#########', 'o.o.o.o.o'],
  book: ['###...###', '#oo#.#oo#', '#oo###oo#', '#oo###oo#', '#oo###oo#', '.##.#.##.', '....#....'],
  phone: ['.#######.', '###...###', '##.....##', '..#####..', '.##ooo##.', '.##ooo##.', '.#######.'],
  dumbbell: ['.........', '.#.....#.', '##.....##', '####o####', '##.....##', '.#.....#.', '.........'],
  house: ['....#....', '...###...', '..#####..', '.#######.', '..#o#o#..', '..#####..', '..##o##..'],
  pot: ['...o.o...', '..o.o....', '.#######.', '#########', '.#######.', '.#######.', '..#####..'],
  moon: ['...###...', '.###.....', '###....o.', '###......', '###...o..', '.###....#', '..#####..'],
  graduation_cap: ['....#....', '..#####..', '#########', '..#####.o', '..#####.o', '...###..o', '.........'],
  water_drop: ['....#....', '...###...', '..#####..', '.##o####.', '.##o####.', '.#######.', '..#####..'],
  gift: ['..o...o..', '...o.o...', '####o####', '####o####', 'ooooooooo', '####o####', '####o####'],
  pencil: ['......oo.', '.....####', '....####.', '...####..', '..####...', '.o###....', '.oo......'],
  music: ['...#####.', '...#####.', '...#...#.', '...#...#.', '.###.###.', '.###.###.', '..#...#..'],
  paw: ['..#...#..', '#.#...#.#', '#.......#', '...###...', '..#####..', '..#####..', '...#.#...'],
  briefcase: ['...###...', '..#...#..', '#########', '#########', '###ooo###', '#########', '#########'],
};
export const NAMES = Object.keys(PICTURES);

const STUDY = /\b(stud(y|ying)|homework|learn\w*|revis(e|ing)|practi[cs]e)\b/;
const WORDS = [
  ['paw', /\b(dogs?|cats?|puppy|kitten|pets?|vet)\b/],
  ['music', /\b(piano|guitar|violin|sing|singing|music|choir|drums)\b/],
  ['pencil', STUDY],
  ['pencil', /\b(write|writing|draw|drawing|journal|essay|paint|sketch|letter)\b/],
  ['dumbbell', /\b(gym|work ?out|exercis\w*|lift\w*|weights?|push-?ups?|yoga|stretch\w*|train)\b/],
  ['shoe', /\b(run|running|runs|jog\w*|walk\w*|hik\w*|steps)\b/],
  ['phone', /\b(call|phone|ring|text|message|email|reply|facetime)\b/],
  ['graduation_cap', /\b(exam|class|course|graduat\w*)\b/],
  ['book', /\b(read|reading|book|chapter|novel)\b/],
  ['moon', /\b(sleep|bed|nap|wake|bedtime)\b/],
  ['water_drop', /\b(water|drink|shower|swim\w*|pool|plants?)\b/],
  ['pot', /\b(cook\w*|bak\w*|dinner|lunch|breakfast|eat|soup|cake|meal)\b/],
  ['house', /\b(clean\w*|tidy\w*|laundry|dish\w*|vacuum\w*|room|kitchen|desk|trash|chores?)\b/],
  ['gift', /\b(gifts?|presents?|wrap|birthday|card)\b/],
  ['briefcase', /\b(work|project|boss|meeting|report|bills?|cv|resume|job|submit)\b/],
];
// The model picks one when a promise is made. Older promises fall back to words.
export const pictureFor = (text, chosen) => chosen === 'graduation_cap' && STUDY.test(String(text).toLowerCase()) ? 'pencil' : PICTURES[chosen] ? chosen : WORDS.find(([, re]) => re.test(String(text).toLowerCase()))?.[0] || '';
