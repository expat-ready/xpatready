# FO-11u concept review, round 2 (records-only PR, diff only)

**0 Important, 3 Nit, 0 Pre-existing**

Reviewed: branch `claude/stoic-ritchie-pk3fcv`, head `1dde6f508157cd04e5de76de9b386fef68b9254c`. Round 1 (`review-concept-r1.md`) reviewed `9100938897`, which is now merged. This round reads only `git diff origin/main...1dde6f5081` (REVIEW.md §6 round 2, P-277 "round 2 is diff only"): `concept.md`, `design/fo11u-boards.html` and `qa/reviews/claude-stoic-ritchie-pk3fcv.pr-body.md`. The diff also adds the round-1 review file itself, which this round does not re-review. A new finding raised here has to sit in that diff.

**Journey test (skill journey-test, reviewer role): not run, no score.** As in round 1, this PR is records only and there is nothing built to walk on the builder's ports. The journey score belongs to the build PR's review.

**Risky PR (REVIEW.md §5):** no. The PR has no code, no schema, no permissions change and no CI change.

## Round-1 findings

| Round 1 | Fix in this diff | Result |
|---|---|---|
| **I1** four edits outside FO-11's touch list, with no tech-lead OK asked | concept.md:11 names the four files: `front-office/routes.tsx` (the file exists, and every front-office page joins it with one line), `platform/account-sections.ts`, `prospect-page.tsx` and `lead-page.tsx`. It also says the Templates section and the state line are a reading of the row that the tech lead may narrow. Question 2 (b) (concept.md:48) asks for the OK, with the recommendation first and a baton check on the two sales pages. §9 (concept.md:55) makes "the four outside lines OK'd by the tech lead" a condition of ready. | **Fixed** |
| **I2** "the boards draw every state named", and they did not | New board S7 (boards:151-167) draws loading (with `role="status"`), the load error with Try again, connecting, "Confirm it's you" before Connect, no templates, no wording (with the empty-field error), no WhatsApp number with "Edit the phone", no opt-in wording, stopped by staff with Record offered again, STOP on the number (including the shared-number case), the read-only line with no buttons, and the company prospect. The step-up before Disconnect was already in S3 (boards:107). S4 no longer draws radios, and they moved to a separate Part 2 board (boards:170-174). So the Done when claim now holds. | **Fixed** |
| N1 161 characters | boards:86 says "161 of 4,000". I counted 161. | Fixed |
| N2 at most three questions | concept.md §7 now has three: two for the tech lead and one for the founder. French moved into BR-5 as the default ("the founder only needs to object"). The PR body still lists the old four: see Nit 1. | Fixed in the concept |
| N3 link target for "Edit the phone" | BR-6 (concept.md:19) says it opens the lead page's Phone row through the prospect's `leadId`, and stays plain text when there is no lead. Board S5 (boards:143) says the same. | Fixed |
| Q: a number two people share | BR-6 takes the STOP reason from the number's suppression and words it "this number replied STOP on <date>". S7 draws it. | Answered |
| Q: a changed number after a STOP | BR-6 and BR-8 (concept.md:19,21) say the state follows the gate on the current number, "never the person's withdrawal row alone". | Answered |

**Checks on the new text.** No new immigration or Meta value is added. The new dates (6 and 7 Dec 2026), the 555-01xx number, "Client A" and "Northwind Consulting Ltd." are Sample, and S7's note says "Sample". There are no personal names (roles only: the Owner, the front desk). No codes appear in the user-facing copy. The one code is `agent/prospect:edit`, which sits in a parenthetical board annotation, not in screen copy. The boards and the concept agree, apart from Nit 3. The concept asks three questions.

## Findings

### Important
None.

### Nit (at most 3)

* **N1** The PR body was not updated past its Explainer (bug class: stale record). `claude-stoic-ritchie-pk3fcv.pr-body.md:30-34` still asks the old four questions, including founder (a) and (b). The Explainer (pr-body.md:5) refers to "question 2 (b)" by the concept's new numbering, so the two lists disagree. "Review findings, each answered once" (pr-body.md:27) lists only the challenge, not round 1's I1, I2 and N1-N3. *Fix:* copy concept §7's three questions into `## Questions`, and add one line to Review findings: "Review round 1 (`review-concept-r1.md`, 9100938897): I1 fixed (question 2 (b), §2, §9); I2 fixed (S7, Part 2 board); N1-N3 fixed; shared or changed number answered in BR-6 and BR-8."
* **N2** Cross-references went stale when the questions were renumbered (bug class: dangling reference). concept.md:44 says "the WhatsApp tick on public forms (question 3)", but the tick is now part of question 2 and question 3 is the STOP question. concept.md:52 says "founder question (a)", which is now question 3. *Fix:* use "(question 2)" at :44 and "(question 3)" at :52.
* **N3** Board S4's STOP state keeps the old wording (bug class: board and concept disagree). boards:128 reads "opted out by replying STOP on 6 Dec 2026", while BR-6 and BR-8 (concept.md:19,21) and S7 (boards:161) now say "this number replied STOP". A builder porting S4 would ship the person-level wording that the shared-number fix replaced. *Fix:* in S4, write "WhatsApp is off for Client A: this number replied STOP on 6 Dec 2026. WhatsApp cannot be restarted here."

### Pre-existing
None.

## Questions
None new. The three questions in concept §7 stand for the tech lead and the founder.

Verdict: Approve 1dde6f508157cd04e5de76de9b386fef68b9254c
