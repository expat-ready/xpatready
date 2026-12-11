# Journey test: the portal's "Still needed" (CP1-STILLNEEDED, R1.101, part 1); fresh reviewer, 11 Dec 2026

Head `f5d3688b8d8232c148c4d0ad4f663bf1cddebb01`. I ran an isolated copy, `frcp1`, on :4477 (AI_LIVE=off, PLATFORM_IDENTITY=local) and stopped it afterwards. Cost: US$0.

The Sample family is the browser check's fixture (`tests/runtime/cp1-family.ts`): Client A, a spouse and a child of 10, on a Visitor visa. Client A signed in to the portal through the invitation.

## Journeys (client persona: the principal applicant, CP1-D9)
1. **Main path:** "What do I still have to send?"
   * Steps: open the portal, open the case, read "Still needed".
   * Expected: every person's open documents and answer parts, with whose they are.
   * Result: the list is drawn under each person, and the child's sent-back line shows "From your case officer: …".
2. **Help in place:** "Which questions?"
   * Steps: focus "Show the questions" and press Enter.
   * Result: the list opens and the arrow turns. The summary is 44 px tall.
   * **But:** "Personal details: 39 answers to give" lists "Current marital status" 3 times, and "Date of birth" and "Country or territory of birth" twice each. These are the mother's and father's questions, merged in without saying whose (review I1).
3. **Error:** the still-needed read fails. I forced a 500 on the route.
   * Result: only this section shows "We couldn't load this. Try again."
   * Pressing "Try again" after the route recovered draws the list. The rest of the page is unaffected.
4. **Wrong case id:** a made-up UUID draws "We can't find that case" and no list.
5. **Small screen:** at 400 px there is no sideways scroll, and long questions wrap.
6. **Across the boundary:** completing an item on the family link removes it from the portal without a reload. I saw this in check B2, 18/18 on my copy. The portal has no door to the item yet, by design: one line says the work is done on the secure link.

## Data underneath
* The family read and the questionnaire read agree, part for part.
* The merged items come from parts whose `about_label` is "…'s mother" or "…'s father", folded into the owner's item.
* `check_cp1_stillneeded.ts` passed 37/37: the line moved Requested → Received once, and a second upload with the same version was refused with 409.

## Break it
* A wrong id by URL gives 404.
* Another client's session gives 404, and no session gives 401 (R1).
* An own link used before "Read this first" gives 403 in words (R5).
* A private adult appears to the family as a count only (R4, B4).

I found no breach.

## Score
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | The list is read; each item names its person and part |
| Next step obvious | 1 | "Answer and upload these on your secure link…"; no dead link (B1 fail) |
| Plain words | ½ | The same question is listed several times, with no word for whose it is (I1) |
| Feedback and state | 1 | Loading skeleton, empty line (B6), and an error box for this section only |
| Correct data | ½ | Counts include relatives' questions shown as the person's own (I1) |
| Error recovery | 1 | "Try again" recovered without a reload |
| Accessibility and sizes | 1 | axe 0 at 375/1024/1440 px; keyboard opens the fold-out; no sideways scroll at 400 px |
| Speed | ½ | Not timed against the STANDARDS.md §9 budgets |
| Visual quality | ½ | 60 items, 4,884 px; "Updates on this case" starts at 5,244 px (earlier Q3) |
| Trust and sources | 1 | Sample banner; the firm's note is marked "From your case officer" |

**7.5 / 10, below the pass mark of 8; no criterion at 0.**

Fixes, most valuable first:
1. Attribute relatives' questions, or give each relative its own item (I1). This raises "Correct data", "Plain words" and part of "Visual quality".
2. The founder's answer on the list's length (Q3).
3. Time the page against the §9 budgets.

**Could not test:** a real screen reader; an intended client's unaided walk (D17 and D20 stay with the founder); client sign-ins with PLATFORM_IDENTITY=platform.
