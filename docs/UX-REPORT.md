# UX and design report

December 29, 2026. Branch: `design-polish`. Reviewed at desktop (1280x800) and phone (390x844) size, in nine states.

![Desktop, before and after](before-after-desktop.jpg)
![Phone, before and after](before-after-phone.jpg)

## Verdict before the changes

The sweater, the colours and the lettering were already distinctive, and text contrast passed. The page around them was the problem: two cream panels with a small avatar, which read as a chatbot beside a picture.

## Issues, ranked

| Priority | What was wrong | Effect on the user | Change | Effort |
| --- | --- | --- | --- | --- |
| High | Nothing linked talking to knitting | The central idea had to be explained | A strand of yarn runs from the talk button into the current row. It ripples with your voice, and with hers | Medium |
| High | Auntie was a small avatar | She felt like a chatbot | Larger, in an armchair, with a speech bubble. She cheers, gasps and tilts her head | Medium |
| High | A first visit did not explain the sweater | No reason to make a promise | Three knitted samples: keep it, postpone it, break it | Small |
| High | Promises looked like a to-do list, mostly below the fold | It read as a productivity app | Tags that each carry their own row's knitting, beside the sweater's column | Medium |
| High | Listening, thinking and speaking looked alike | Unclear when to talk | Each has its own words in the bubble, plus ring, yarn and needles | Small |
| Medium | The login was an empty box | A weak first impression | Auntie at the door, one line on what she does, and a finished sample sweater | Small |
| Medium | Dots ran behind text; "0% ugly" showed before any result | Harder to read, and meaningless | Tone-on-tone wallpaper. The score and share button wait until they mean something | Small |
| Medium | Buttons were 25 to 37 px high | Easy to miss by thumb | At least 44 px | Small |
| Medium | On phones the talk button scrolled away | The main action was lost | A small yarn ball follows, and hides when the big one is visible | Small |
| Medium | "Start over" sat among everyday buttons | Risk of erasing by accident | Moved into "Auntie's drawer". It still needs two taps | Small |
| Low | Blank space under the sweater | Pushed promises down | Drawing cropped to the garment | Small |
| Low | Fonts came from Google | An extra outside request | Served by the app. Licences in `FONT-LICENSES.txt` | Small |

## Kept on purpose

Pine, berry, cream and gold; Bagel Fat One and Atkinson Hyperlegible; the sweater, its rows and its knitting animations; the row stories, toast and share card.

## Tests executed

- 68 of 68 browser checks passed in Chromium, covering every feature and the new states.
- At 320, 390, 768, 1024 and 1440 px wide: no sideways scrolling, and every visible control in the room is at least 44x44 px.
- Text contrast is at least 4.5 to 1 for the text measured in the main room at desktop and phone size.
- Keyboard: the first 12 stops all show focus, starting with the talk button.
- Reduced motion turns off the animations and keeps the yarn still.
- 34 of 34 automated tests passed.

## Not tested

- **Real people.** These are design checks, not usability sessions. Watch a friend make a first promise without helping.
- Real phones, Safari, Firefox and screen readers.

## Added afterwards

- Every finished promise is now reachable: the newest five show first, then twelve more at a time.
- Promises too old to still be on the sweater get their own knitting back, on the tag and in the story.
- With a long sweater, the yarn climbs between the columns instead of crossing the text.
- Checked with 40 finished promises.
