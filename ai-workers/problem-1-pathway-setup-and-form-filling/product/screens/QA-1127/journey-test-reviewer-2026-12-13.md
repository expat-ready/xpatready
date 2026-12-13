# QA-1127 journey test, reviewer role, 13 Dec 2026

Commit `951783c33c` · isolated copy `rev1127` on :4442 (finished story family case, then stopped) · headless Chromium
through the project's launch options · screenshots in the reviewer's scratchpad `rev/` and the builder's `walk/`.

## Journeys (persona: Client A, answering for the family)
1. **Main: see what is left, by person.** Open the questionnaire and read the count. The overview read "65 of 65 topics
   done", one row per topic under "About Priya Raman" and the others, with Done pills. Held.
2. **Alternate: a new form applies.** Change marital status to Common-law (PUT as the client). The overview then read
   "66 of 68 topics done": "Statutory declaration of common-law union · 1 to answer" and "Other documentary
   evidence · In progress". The new topics appear, as BR-4 accepts (QA-388 stays open). Held.
3. **Keyboard: continue.** Focus "Continue where you left off" and press Enter. The page opened in 96 ms with focus on the
   h1, and the line read "Priya Raman · Statutory declaration of common-law union". Held.
4. **Error: a bad date.** Type "1" into the date parts and press Save and continue. The client stays on the page with
   "There is a problem", linked lines and the typing kept; the topic reads "Needs fixing" on the overview. Held.
5. **Recovery: come back.** Reload the overview. The count is unchanged and the Continue target is the same. Held.
6. **Screen sizes.** At 375 px every page was walked by the builder's check (170 pages, total steady, no sideways scroll).
   At 1024 px and 200 % zoom (512 css px) there was no sideways scroll. axe found nothing serious or critical on the
   overview, the first page and a relative's page at 375, 1024 and 1440 px (check 30/30, my run).
7. **Boundary: the principal's progress line for an adult.** It counts topics (engine check C6.16 BR-7, QA-1127). I did not
   walk it in the browser.

## Data underneath
One PUT stored once: `person.marital_status` became `common_law`, DECLARED, by user-P. The view moved from 170 to
174 pages and from 65 to 68 topics; no earlier page key moved. There were no `~new` pages, no duplicate topic titles, and
no topic's pages were split apart. Engine property 3: the same facts, answers and rows before and after the regrouping.

## Break it
* The heading shows a page count: "Personal details (1 of 11)", "Priya Raman's mother (1 of 4)", 122 of 170 pages
  (review I1, Important).
* A latent duplicate topic when a form adds questions to a section already in the base (engine probe only; review
  Questions).
* The done notice says "Every part is answered" while the count says topics (review N1).
* `/api/demo/status` returns 403 for the client actor (demo chrome; not compared with the base).

## Score
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | answered and saved a page; the overview updated |
| Next step obvious | 1 | Continue goes to the first page not done; Save and continue moves on |
| Plain words | ½ | "(1 of 11)" in the h1 (I1); "part" vs "topics" (N1) |
| Feedback and state | 1 | In progress / Needs fixing / Done; "✓ Saved"; summary |
| Correct data | 1 | stored once, exact value; same facts (engine property 3) |
| Error recovery | 1 | summary with links, typing kept, "leave them for now" |
| Accessibility and sizes | 1 | axe clean at 3 widths; keyboard; 200 % with no sideways scroll |
| Speed | 1 | 96 ms to open a page, 426 ms to save |
| Visual quality | 1 | team look, 14 px muted line, one primary button |
| Trust and sources | 1 | Sample banner; no AI on this screen; "Why we ask" |

**9.5 / 10, pass** (8 or more, no 0). To raise "plain words": fix I1 first, then N1.
Not tested: a real screen reader; an unaided walk by an intended user (D17, D20 stay with the founder); `JOURNEY_STRICT=1`
replay (the 403 above would trip it, since it fails on any console error).
