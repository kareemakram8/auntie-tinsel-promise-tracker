// Things you can simply ask her. Answered from her records, without the AI, so
// they are quick, always true, and work for somebody who cannot see the page.
import { ugliness, wardrobe } from './sweater.js';

const plain = t => t.toLowerCase().replace(/[\u2018\u2019]/g, "'").replace(/[^a-z' ]/g, ' ').replace(/\b(auntie|aunty|aunties|aunt|anti|antie|anty|ante|antsy|tinsel|tinsels|tinsell|please|hey|hello|okay|ok|dear|now|so|um|uh|can you|could you|would you|will you|just|for me|then)\b/g, ' ').replace(/\s+/g, ' ').trim();
const ASKS = [
  // Speech is untidy, so a goodbye may carry a few odd words, as long as none of them could belong to a promise.
  ['bye', /^(thank you |thanks |that's all |right |well |alright |all right |and |oh )*(good ?bye|bye|bye bye|good ?night|see (you|ya)|talk to you (later|soon)|speak (to you )?(later|soon)|stop listening|that's all|that is all|that'll be all|that will be all|turn off your ears|turn your ears off|switch off)(?!.*\b(i|i'll|i'm|he|she|my|his|her|we|party|at|on|to|say|said|call|because)\b)( [a-z']+){0,4}$/],
  ['list', /^(what (have|did) i (promised?|say i would do)( you| today| so far)*|what('s| is) (on )?my (list|promises)|what are my promises|(read|tell|give) (me )?(out )?my (list|promises)( to me| back( to me)?)?|what do i (have to|need to|still have to) do( today)?|what('s| is) left( to do)?|what am i supposed to do)$/],
  ['sweater', /^(what does my sweater look like|(describe|tell me about) (my|the) sweater|what('s| is) (on )?my sweater( like)?|how('s| is| does) my sweater( look| looking| doing| going)?( like)?|how ugly is (it|my sweater))$/],
  ['undo', /^(undo|undo (that|it)|take (that|it) back|that's (wrong|not what i said)|that is (wrong|not what i said)|i didn't say that)$/],
  ['again', /^((say|repeat) (that|it)( again)?|repeat|what did you say|pardon|say again)$/],
  ['marjorie', /^((ask|call|ring|phone) marjorie|what does marjorie (say|think)|let me (speak|talk) to marjorie)$/],
  ['letter', /^(read (me )?(my|your|the) (christmas )?letter)$/],
  ['help', /^(help|help me|what can i (say|ask|do)|how does (this|it) work)$/],
];
export const askedFor = text => { const t = plain(text); return text.length < 90 ? ASKS.find(([, re]) => re.test(t))?.[0] || null : null; };

const NUM = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'], num = n => NUM[n] || String(n), cap = t => t[0].toUpperCase() + t.slice(1);
const when = (due, today) => {
  const n = Math.round((Date.parse(due) - Date.parse(today)) / 864e5), d = new Date(due + 'T12:00:00Z'), day = d.toLocaleDateString('en', { weekday: 'long', timeZone: 'UTC' });
  return n < -1 ? `it was due ${num(-n)} days ago` : n === -1 ? 'it was due yesterday' : n === 0 ? 'due today' : n === 1 ? 'due tomorrow' : n < 7 ? `due on ${day}` : `due on ${d.toLocaleDateString('en', { month: 'long', day: 'numeric', timeZone: 'UTC' })}`;
};
export function readList(s, today) {
  const open = s.promises.filter(p => p.status === 'open').sort((a, b) => a.due < b.due ? -1 : 1);
  if (!open.length) return 'Nothing at all, dear. Your list is empty, and my needles are cold. Promise me something.';
  const some = open.slice(0, 6), more = open.length - some.length;
  return `You have ${num(open.length)} ${open.length === 1 ? 'promise' : 'promises'} waiting. ${some.map(p => `${cap(p.text)}, ${when(p.due, today)}.`).join(' ')}${more ? ` And ${num(more)} more after that.` : ''}`;
}
const LOOK = { pending: 'just started, and still on the needles', kept: 'kept, so it is a lovely neat row', broken: 'broken, so it is all neon stripes and googly eyes', excuse: 'put off, so it is gray, with a loose thread' };
export function describe(s) {
  const w = wardrobe(s.rows).at(-1);
  if (!w?.rows.length) return 'There is only a collar so far, dear. Make me a promise and I will start the first row.';
  const rows = [...w.rows].sort((a, b) => a.slot - b.slot), settled = rows.some(r => r.kind !== 'pending');
  return `It is called ${w.design}, and it has ${num(rows.length)} of five rows. ${rows.map((r, i) => `Row ${num(i + 1)}, ${r.text}: ${r.kind === 'broken' && r.again ? 'broken again, so it says AGAIN in big letters' : LOOK[r.kind]}.`).join(' ')}${settled ? ` All together, it is ${ugliness(rows)} percent ugly.` : ''}`;
}
export const HELP = 'Tell me a promise, or tell me how one went. You can also ask: what have I promised? What does my sweater look like? Say "take that back" if I heard you wrong, and "goodbye, Auntie" when you are done.';
