# Audit, 29 December 2026

The ten most important problems found in version `b3d916b` (the version live on that date). Each was reproduced before it was fixed. All ten are fixed on `hackmas-round-2`.

| # | Severity | File | How to reproduce | Expected | What happened | Fix |
|---|---|---|---|---|---|---|
| 1 | Critical | `server.js` | Send "Did it" twice for one promise (two tabs, or a retry) | The second changes nothing | The second marked a different promise as kept | A settled promise is answered by the code and never reaches the AI |
| 2 | Critical | `lib/store.js` | The AI returns `forget` during small talk | Nothing is deleted | The promise and its row were deleted | Deleting needs words such as "never", "wrong" or "take it off" |
| 3 | High | `lib/store.js` | The AI returns `resolve` when the user only makes a new promise | Existing promises stay open | An open promise was closed | Closing needs words that report something |
| 4 | High | `lib/store.js` | Say you will do a future or overdue promise today | It moves to today | Refused, and she said she was lost | Today is now a valid new date |
| 5 | High | `lib/store.js` | Damage `memory.json` | The last good copy is used | The app stopped working | A second copy is kept, and the damaged file is set aside |
| 6 | High | `lib/gateway.js` | The AI service never answers | A quick, clear failure | Waited up to three minutes | Limited to about 47 seconds, and your words are given back |
| 7 | Medium | `server.js` | Undo after changing her voice | Only the last turn is undone | The whole memory was rewound, settings included | Undo restores promises, rows, facts and messages only |
| 8 | Medium | `server.js` | Press two "Did it" buttons quickly, then open the first row | Her comment is there | It said she had not been keeping notes yet | Her first words are saved with the row at once |
| 9 | Medium | `server.js` | Press "Did it" on "visit grandma in hospital" | Kept at once, with kindness | Nothing changed until the AI answered | Settled at once, with no joke |
| 10 | Medium | `lib/sweater.js` | Fill two sweaters | They look like different sweaters | The same sweater in new colours | Six separate designs |

Also found and fixed: `agent-check.js` always failed one repeat test because of an outdated comparison; she could say "corrected" when nothing had changed; a waiting picture could be cream on cream; after "Didn't", a laptop screen cut off Auntie's reaction.
