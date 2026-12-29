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
  briefcase: ['...###...', '..#...#..', '#########', '#########', '###ooo###', '#########', '#########'],
};
export const NAMES = Object.keys(PICTURES);

const WORDS = [
  ['dumbbell', /\b(gym|work ?out|exercis\w*|lift\w*|weights?|push-?ups?|yoga|stretch\w*|train)\b/],
  ['shoe', /\b(run|running|runs|jog\w*|walk\w*|hik\w*|steps)\b/],
  ['phone', /\b(call|phone|ring|text|message|email|reply|facetime)\b/],
  ['graduation_cap', /\b(study\w*|homework|exam|class|course|learn\w*|revise|essay|practi[cs]e)\b/],
  ['book', /\b(read|reading|book|chapter|novel|write|journal)\b/],
  ['moon', /\b(sleep|bed|nap|wake|bedtime)\b/],
  ['water_drop', /\b(water|drink|shower|swim\w*|pool|plants?)\b/],
  ['pot', /\b(cook\w*|bak\w*|dinner|lunch|breakfast|eat|soup|cake|meal)\b/],
  ['house', /\b(clean\w*|tidy\w*|laundry|dish\w*|vacuum\w*|room|kitchen|desk|trash|chores?)\b/],
  ['gift', /\b(gifts?|presents?|wrap|birthday|card)\b/],
  ['briefcase', /\b(work|project|boss|meeting|report|bills?|cv|resume|job|submit)\b/],
];
// The model picks one when a promise is made. Older promises fall back to words.
export const pictureFor = (text, chosen) => PICTURES[chosen] ? chosen : WORDS.find(([, re]) => re.test(String(text).toLowerCase()))?.[0] || '';
