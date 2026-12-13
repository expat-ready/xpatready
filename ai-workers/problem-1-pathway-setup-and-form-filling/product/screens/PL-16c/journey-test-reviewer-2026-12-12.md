# PL-16c journey test (reviewer role), 12 Dec 2026, head d57f237f0eaffcde6e7f9c3c1ff1bda92df41695

Isolated copy `rev_pl16c` on :4444 (never :4400), first after the builder's check (33/33), then a fresh copy for PL-16's own
check (60/60). Playwright headed-equivalent script (scratchpad, not committed), Chromium, live AI off, US$0.

## Journeys
1. **Author, main path (1440 px).** Shared library › Fields › "Violent organization association" (drafted wording).
   Expected: pill "Drafted · Sample: not shown to clients", the wording as the client reads it, Accept. Held: all three
   show; keyboard only (focus the box, Tab lands on the Accept button, Enter) accepts; the pill becomes
   "Accepted: in the next release", with "Accepted by Configuration author on 12/12/2026". Load 0.96 s.
2. **Author, bad input.** Typed `Have {u} applied { before?`, pressed Accept. Expected: refused in words, input kept.
   Held: refused with "Only {you}, {your}, {them} and {yourself} may be in braces …", input kept. Off: the message is a
   toast in the bottom-right that covers the Accept button, not on the field; the live "The client reads:" line shows the
   raw braces before the refusal.
3. **Author, a field with no drafted wording** (person.passport_country_of_issue): pill "None", a box and "Accept this
   wording"; no "The client reads:" preview until something is accepted.
4. **Wrong role.** Immigration expert (user-C): box and button disabled, "Read only" notice. Case officer: the library
   page refuses (403, as before); the route refuses the officer's POST with 403 (server side).
5. **Sizes.** 1024 px and 400 px: no sideways scroll (0 px overflow). axe-core on the panel: 0 serious or critical.
6. **Break it.** Two accepts at once on person.gender: both 200, one DRAFT row v2 (last writer wins under the field
   lock), no duplicate version. French and Japanese text accepted (200). Unknown field: 404 "This field is not asked
   anywhere yet: place it first." Officer by URL: 403.
7. **Across the boundary (release to case).** The builder's check (33/33 on my copy) and PL-16's check (60/60 on a fresh
   copy) cover release 1 → case → seed change → release 2 → old case keeps its wording and lists.

## Data underneath
person.gender after journey 6: v1 PUBLISHED DRAFTED "What is {your} gender?", v2 DRAFT ACCEPTED "… take 2?", by user-A.
An older-release simulation (release snapshot = the draft's content without `client_words_from_release`, same sha256)
shows `matches_release: true` and one change line "client_words_from_release changed" (review.md I1).

## Score (QUALITY.md "Journey score")
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | J1: accepted by mouse and by keyboard |
| Next step obvious | 1 | Pill plus one button, label "Accept drafted wording" / "Accept this wording" |
| Plain words | 1 | "Drafted · Sample: not shown to clients"; the hint explains the four template words |
| Feedback and state | 1 | Pill, who and when, success toast "saved as a draft version; the next release publishes it" |
| Correct data | 1 | One draft row per accept, ACCEPTED with by and at; server refuses wrong role |
| Error recovery | ½ | Refusal in words and input kept, but in a toast, not on the field (EXPERIENCE §10) |
| Accessibility and screen sizes | 1 | axe 0 serious; 1024 and 400 px no overflow; keyboard path works |
| Speed | 1 | Field page with panel 0.96 s |
| Visual quality | ½ | The error toast covers the Accept button; no preview in the "None" state |
| Trust and sources | 1 | Sample marked; accepted by whom and when; lists carry IMM 5257 citation |

**8.5 / 10, no 0: pass.** To raise it: put the refusal on the field (Error recovery); show the preview in every state and
keep the toast off the button (Visual quality).

Not tested: a real screen reader; an intended user's unaided walk (D17, D20 stay with the founder); 200 % zoom by hand
(400 px width used as its stand-in).
