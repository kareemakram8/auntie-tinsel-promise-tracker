// What somebody's own words are allowed to settle, what she may ask afterwards,
// and what is written down about it. No AI in here: the model proposes, this decides.
import { clean } from './store.js';
import { key as words } from './voice.js';
// The words that say which promise is meant: "I cleaned my room" and "clean my room" share two of them, "call my brother" none.
const LIGHT = new Set('my his her our their some go do get have take today tomorrow tonight then just'.split(' ')), PAST = { ran: 'run', went: 'go', wrote: 'write', ate: 'eat', bought: 'buy', rang: 'ring', spoke: 'speak', swam: 'swim', paid: 'pay', sent: 'send', met: 'meet', saw: 'see', made: 'make', baked: 'bake', drank: 'drink', sang: 'sing', drew: 'draw', built: 'build', gave: 'give', taught: 'teach', slept: 'sleep', rode: 'ride', studied: 'study', tidied: 'tidy', phoned: 'phone', practised: 'practise', practiced: 'practice' };
const key = t => words(t).filter(w => !LIGHT.has(w)).map(w => PAST[w] || (w.length > 4 ? w.replace(/(?<=[a-z]{3})(ed|ing|s)$/, '') : w)).map(w => w.length > 4 ? w.replace(/e$/, '') : w);

// How a check-in is known. She has no way to see anybody's real life, so today
// everything is self-reported. The other two exist for sources that do not exist yet.
export const LEVELS = { self: 'self-reported', evidence: 'evidence-supported', external: 'externally verified' };
export function classify(source) {
  if (source?.kind === 'service' && source.trusted === true && source.confirms === true) return LEVELS.external;
  if (source && ((source.kind === 'evidence' && source.volunteered === true) || (source.kind === 'service' && source.trusted === true))) return LEVELS.evidence;
  return LEVELS.self;                                   // a yes, a story, a voice note: all somebody's word
}

const tidy = t => t.toLowerCase().replace(/[\u2018\u2019]/g, "'").replace(/\s+/g, ' ').trim();
const YES = "yes|yep|yeah|yup|of course|absolutely|indeed|sure did|i sure did";
const NOT = /n't\b|\b(not|never|no|nope|forgot|skipped|missed|failed|unable|gave up|instead of|without|neither|nor)\b/;
const NEARLY = /\b(almost|nearly|not quite|half ?way|halfway|half|partly|partially|sort of|kind of|kinda|just about to|about to|was going to|were going to|tried|meant to|wanted to|planned to|supposed to)\b/;
const AHEAD = /\b(i'll|i will|we'll|we will|going to|gonna|will do|promise to|plan to|want to|have to|need to|must|should|if|when i|once i|wish|would|could|might|i'd|we'd|dream|dreamed|dreamt|imagined|gotta|i've got to|have got to|been (?:meaning|thinking|planning|hoping|trying))\b/;
// Somebody else's news: "my brother called me" is not a call you made.
const THEIRS = /^(?:(?:auntie|well|oh|and|so|then|today|yesterday) )*(?:he|she|they|you|(?:my|our|his|her|their) [a-z]+) (?:just |finally |already |has |have |had )*(?!(?:done|finished|completed|sorted|fixed)$)(?:VERBS|[a-z]+ed)\b|\b(?:called|rang|phoned|texted|told|visited|apologi[sz]ed to|spoke to|wrote to) me\b/;
const VERBS = 'did|done|finished|completed|managed|went|gone|ran|made|got|took|kept|wrote|written|ate|eaten|drank|swam|slept|bought|sent|paid|met|saw|told|spoke|rang|built|sang|learnt|taught|gave|brought|won|drove|rode|flew|woke|fed|held|left|had|sorted|sat|stood|threw|caught|found|fixed|grew|hung|laid|lit|sold|showed|spent|swept|wore|wrapped|cast|drew|dug|began|began to|came|chose|been|said|was at|were at';
const NOT_DEEDS = 'need|bed|red|tired|bored|scared|excited|worried|embarrassed|feed|seed|speed|indeed|naked|promised|wanted|planned|hoped|decided|started|tried|supposed|annoyed|exhausted|interested|confused|hundred|weed|breed|shed|sacred|aged|wicked|united|used';
// "run", "read" and "put" look the same tomorrow and yesterday, so they need somebody doing them.
const DEED = new RegExp(`\\b(?:i|we|i've|we've|have) (?:just |finally |actually |already )*(?:run|read|put|cut|hit|beat|set|shut)\\b|\\b(${VERBS})\\b|\\b(?!(?:${NOT_DEEDS})\\b)[a-z]{2,}ed\\b|\\b(i|we)'ve\\b`);
const THEIR = new RegExp(THEIRS.source.replace('VERBS', VERBS));
const clauses = t => tidy(t).split(/[.,;:!]+|(?<=\?)|\b(?:and then|and|but|then|though|although|because|since|except)\b/).map(c => c.trim()).filter(Boolean);
const happened = c => DEED.test(c) && !NOT.test(c) && !NEARLY.test(c) && !AHEAD.test(c) && !THEIR.test(c) && !/\?$/.test(c) && !/^(did|have|has|had|was|were) (i|we|you)\b/.test(c) && !/^(please |just |can you |could you )*(mark|pretend|say|write|record|count|consider|tell|knit|set|imagine|act)\b/.test(c);

const EASE = "(?:(?:auntie|dear|well|okay|ok|oh|um|uh|so|honestly|sorry|yes|yep|yeah|no|nope|today|now|then|finally|just|already|really|actually) ?)*", WHEN = '(?: (?:today|yesterday|this morning|this afternoon|this evening|last night|tonight|already|now|at last|finally|in the end|auntie|dear|actually))*';
const DID_IT = new RegExp(`^${EASE}(?:(?:i|we)(?:'ve| have)? ?(?:just |already |finally |actually |really )*(?:did|done|finished|completed|managed)(?: (?:it|that|that one|this|so))?|(?:it's |it is |that's |all )*(?:done|finished|completed)|did it|done and dusted)${WHEN}$`);
const DID_NOT = new RegExp(`^${EASE}(?:i|we) (?:didn't|did not|never)(?: (?:actually|even|really))?(?: (?:do|did|done|manage|finish|get to|get around to|bother))?(?: (?:it|that|that one|to))?${WHEN}$`);
const strip = t => tidy(t).replace(/[.,!?;:]+/g, ' ').replace(/\s+/g, ' ').trim();

// The promise a bare "it" can only mean: the one she asked about last, or the only one there is.
export function meant(s, today) {
  const open = s.promises.filter(p => p.status === 'open'); if (open.length === 1) return open[0];
  const last = s.messages.filter(m => m.role === 'auntie' && !m.told && !m.letter && !m.toast && m.who !== 'marjorie').at(-1);
  if (last) { const w = new Set(key(last.text)), hits = open.filter(p => key(p.text).length && key(p.text).every(k => w.has(k))); if (hits.length === 1 && /\?/.test(last.text)) return hits[0]; }
  const due = open.filter(p => p.due <= today); return due.length === 1 ? due[0] : null;
}
// "I did it." "I didn't do it, I was too tired." Settled without the AI, or not at all.
export function bare(text) {
  text = text.replace(/^\s*((actually|honestly|well|okay|ok|sorry|no|oh|auntie|dear|the truth is|to be honest|fine|truthfully)[\s,.!;:]+)+/i, '');
  const t = strip(text), first = tidy(text).match(/^([^.,;!?]+?)(?:[.,;!?]+| because | since )\s*(.*?)[.!]*$/), head = first ? strip(first[1]) : t;
  if (/\?/.test(text)) return null;
  if (DID_IT.test(t)) return { outcome: 'kept', excuse: '' };
  if (/\byet\b/.test(t) || AHEAD.test(t)) return null;
  if (DID_NOT.test(t)) return { outcome: 'broken', excuse: '' };
  if (DID_NOT.test(head) && first?.[2] && (/^.{1,60}? (because|since) /i.test(text) || !happened(first[2]))) return { outcome: 'broken', excuse: clean(text.replace(/[\u2018\u2019]/g, "'").slice(text.search(/[.,;!?]| because | since /i)).replace(/^[\s.,;!?]*(because|since)?\s*/i, '').replace(/[.\s]+$/, ''), 200) };
  return null;
}
// "I'll do it tomorrow." The day is worked out by the caller.
export const putOff = t => /^(?:i'll|i will|i'm going to|i am going to) (?:just |have to )?(?:do|finish|get to) (?:it|that)\b/.test(strip(t).replace(new RegExp(`^${EASE}`), '')) && !/\b(not|never|maybe|if|and)\b|n't\b|\?/.test(tidy(t));
// May this sentence close this promise as kept? The model's opinion is not enough.
export function completes(words, p, s, today) {
  const open = s.promises.filter(q => q.status === 'open'), says = q => key(q.text), parts = clauses(words), good = parts.filter(happened);
  if (!good.length) { const w = strip(words); return new RegExp(`^${EASE}(${YES})\\b`).test(w) && !NOT.test(w) && !AHEAD.test(w) && !NEARLY.test(w) && meant(s, today)?.id === p.id; }
  const about = (c, q) => { const w = new Set(key(c)); return says(q).some(k => w.has(k)); }, mine = parts.filter(c => about(c, p));
  if (mine.length) return mine.some(happened) || good.some(c => /^(yes )?i did( it)?$/.test(c)) || mine.every(c => !NOT.test(c) && !NEARLY.test(c) && !AHEAD.test(c) && !THEIR.test(c));
  if (open.some(q => q !== p && good.some(c => about(c, q)))) return false;   // that was news about another promise
  return good.some(c => !DID_IT.test(strip(c))) || meant(s, today)?.id === p.id;                 // "I did it" needs an "it"
}
// Do their words name this promise, or was it a guess?
export const named = (words, p) => { const w = new Set(key(words)); return key(p.text).some(k => w.has(k)); };
// Nearly done is not done, and it is not broken either.
export function almost(text) {
  const parts = clauses(text); return /\b(almost|nearly|not quite|half ?way|halfway|half|partly|partially)\b/.test(tidy(text)) && !parts.some(happened) && (/\b(did|done|finish\w*|complete\w*|made|got|there|it|through|way|read|wrote|ran|went|managed)\b/.test(tidy(text))) && !AHEAD.test(tidy(text)) && !/\?/.test(text);
}
// They would rather not. That is the end of it.
export const quiet = t => /\b((do not|don't|would rather not|'d rather not|not) (really )?(want|wanna|wish|ready|going|like)? ?(to )?(talk|speak|discuss|say|go into|get into)\b.{0,24}|mind your own|none of your business|leave it (alone|be)|let's (not|drop it|leave it)|drop it|not now,? (auntie|please)|stop asking|don't ask)/i.test(tidy(t)) && !/\b(i'll|i will) (?!tell|say)/.test(tidy(t)) && tidy(t).split(' ').length < 16;
// "Actually, I didn't." Only ever about the one she has just praised.
export const confesses = t => /\b(i lied|i was lying|i fibbed|i made (it|that) up|that was a lie|that's a lie|that's not true|that isn't true)\b/.test(strip(t)) || bare(t)?.outcome === 'broken';

// ---- The nosy question
const KINDS = [
  ['learn', /\b(study|studied|learn|revise|revision|homework|exam|course|lesson|class|python|javascript|coding|code|math\w*|language|lecture|tutorial|chapters?)\b/, ['What did you learn, dear?', 'Which bit made your head hurt the most?', 'What would you teach me from it, in one sentence?', 'What finally made sense today?']],
  ['move', /\b(run|running|gym|workout|exercise|walk|swim|yoga|cycle|bike|jog|training|stretch|football|dance|hike|climb)\b/, ['How far did you get before you said a rude word?', 'What did you manage, exactly?', 'Which part of it did you enjoy least?', 'Who saw you doing it?']],
  ['read', /\b(read|reading|book|novel|article|magazine)\b/, ['What were you reading, dear?', 'Who was the best character in it?', 'What happened in the last bit you read?', 'Who would you lend it to?']],
  ['people', /\b(call|phone|ring|visit|see|meet|text|write to|email|message|thank|apologi[sz]e|talk to|speak to|mum|mom|dad|brother|sister|friend|grandma|gran|aunt|uncle|cousin)\b/, ['And what did they say?', 'What was the best bit of gossip?', 'How did they sound, dear?', 'What did you two talk about?']],
  ['make', /\b(finish|build|write|draw|paint|project|report|essay|video|website|app|design|presentation|practi[sc]e|piano|guitar|sing)\b/, ['What did you actually get done?', 'Which part are you proudest of?', 'What was the hardest bit?', 'What does it look like now?']],
  ['home', /\b(clean|tidy|wash|laundry|dishes|hoover|vacuum|water|plants?|garden|fix|repair|room|kitchen|bins?|rubbish|iron)\b/, ['What was the worst thing you found?', 'Which corner did you skip, dear?', 'What does it look like now?', 'How long will it stay that way?']],
  ['cook', /\b(cook|bake|dinner|lunch|breakfast|cake|cookies|soup|meal)\b/, ['What was on the menu?', 'How did it turn out, honestly?', 'Who got to eat it?', 'What did you burn, if anything?']],
  ['buy', /\b(buy|shop|shopping|gifts?|present|wrap|parcel|order|post|send)\b/, ['What did you choose, dear?', 'Who is it for?', 'How much ribbon was involved?', 'What nearly went wrong?']],
];
const ANY = ['How did it go, and leave nothing out?', 'What was the best part?', 'What surprised you about it?', 'What would you do differently next time?'];
const HARD = /\b(hard|difficult|struggl\w*|barely|exhaust\w*|tough|painful|hurts?|hurting|stress\w*|overwhelm\w*|worst day|bad day|rough)\b/i;
export const kindOf = text => KINDS.find(([, re]) => re.test(tidy(text)))?.[0] || 'any';
const asked = s => (s.checkins || []).filter(c => c.question);
const alike = (a, b) => { const x = key(a), y = new Set(key(b)); return strip(a) === strip(b) || (x.length > 1 && x.every(k => y.has(k))); };
// Sometimes, never twice running, never more than three times a day, and never
// when the news is heavy or hard won. The first one ever is always asked.
export function curious(s, p, today, words = '', soft = () => false) {
  if (soft(p.text) || soft(words) || HARD.test(words) || p.excuses.some(e => soft(e.text))) return false;
  const kept = (s.checkins || []).filter(c => c.outcome === 'kept' && c.promise !== p.id), last = kept.at(-1);
  if (!kept.length) return true;
  if (last.question || asked(s).filter(c => c.day === today).length >= 3) return false;
  return !kept.at(-2)?.question || parseInt(p.id.slice(0, 2), 16) % 3 > 0 || kept.slice(-2).every(c => !c.question);
}
export function questionFor(s, p) {
  const list = KINDS.find(([k]) => k === kindOf(p.text))?.[2] || ANY, seen = asked(s).map(c => c.question), fresh = list.filter(q => !seen.some(o => alike(q, o)));
  if (fresh.length) return fresh[parseInt(p.id.slice(0, 4), 16) % fresh.length];
  const spare = ANY.filter(q => !seen.some(o => alike(q, o))); if (spare.length) return spare[0];
  return [...list, ...ANY].sort((a, b) => seen.findLastIndex(o => alike(a, o)) - seen.findLastIndex(o => alike(b, o)))[0];     // the one she has not asked for longest
}
const sentences = t => t.match(/[^.!?]+(?:[.!?]+["'\u201d]?|$)\s*/g) || [t];
// Her own question is better than a ready-made one, as long as it is one open question and a new one.
export function takeQuestion(reply, s) {
  const all = sentences(reply), last = all.at(-1).trim(), open = /^((and|now|so|well|tell me|but|dear|then|come on)[, ]+)*(what|how|which|who|where|whose)\b/i.test(last);
  return /\?["'\u201d]?$/.test(last) && open && last.length < 120 && !/\b(when|will|next time|did you (really|actually))\b/i.test(last) && !asked(s).slice(-8).some(c => alike(c.question, last)) ? last : '';
}
export function withoutQuestions(reply) { const rest = sentences(reply).filter(x => !/\?["'\u201d]?\s*$/.test(x)).join('').trim(); return rest.length >= 12 ? rest : ''; }

// Their next words, if they are an answer at all.
export function answers(text) {
  const t = strip(text); if (!t || /\?\s*$/.test(text) || quiet(text)) return '';
  if (/^(i )?(don't|do not|can't|cannot) (know|remember|recall|say|tell)\b|^(nothing|not telling|it's a secret|secret|no comment|dunno|no idea|yes|no|okay|ok|thanks|thank you|hello|hi|hey|bye|goodbye|what|sorry|pardon)( (auntie|dear|you))*$/.test(t)) return '';
  return clean(text, 240);
}
export const ALMOST = ['Almost is not a row yet, dear, but it is closer than nothing. I am leaving it open.', 'Nearly! My needles are hovering. I have written "nearly", and the promise stays open.', 'So close I can smell the sherry. It stays on the list until it is done.'];
export const HUSH = ['Then we shan\'t, dear. I have written nothing down.', 'Quite right. Have a biscuit instead. Nothing has changed.', 'Say no more, dear. It will keep, and so will I.'];
