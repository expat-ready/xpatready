# Review round 1: FO-12s-f1 (R1.36 "Simple automation, message many with consent", clause 2; QA-895), PR #5517

Reviewer: fresh context, did not build it. Commit reviewed: 5dc4eebdca2a3b5bec0af771283d86fa25b4fd46 (`git diff origin/main...5dc4eeb`). Round 1 (full review). Not a risky PR (no money, permissions, schema, migration, CI or merge rules).

**0 Important, 2 Nit, 1 Pre-existing**

Verdict (screen skill): **Ship**. Journey score (reviewer role, the one score for this check): **9.5 / 10**, pass (`journey-test-reviewer-2026-12-06.md`).

## What I ran (isolated copies only, never :4400; live AI off, US$0)
* `tests/check_fo12c_bulk.ts` (scratch database): 47 passed, 0 failed.
* `tests/check_fo12s_automation_browser.ts` on rev_f1 :4691: 67/67.
* `tests/journeys/j_36.ts` on rev_j36 :4692: 31/31.
* My own walk (Playwright, keyboard only from the subject field, as the Case Manager user-T) on :4692 at 1440 px, 1024 px and 1024 px at 200 % (512 css px, scale 2): preview, a consenting lead joins, Send, Preview again, Send. Axe WCAG 2.2 A/AA on the list-changed state: none at 1440 and 200 %; no sideways scroll. Break pass on the API (below).
* `graph.mjs --check`: G1 0, G2 0, G4 0, G5 0 (G3/G6 are repo-wide counts, not this row). Both copies stopped.

## Concept fit (concept r2, BR-1..BR-6; challenge M1-M3, m1-m6)
* **BR-1** met: `service.ts:148-156` re-reads, then checks the key over the echo, then the membership (joined or left → 409 PREVIEW_AGAIN "The list changed since your preview…", nothing written). Tests: join and leave (`check_fo12c_bulk.ts` P fail lines), with and without the echo.
* **BR-2** met: `service.ts:159-162` sends only to echoed will-send people still eligible; a person shown as skipped keeps the preview's reason. Tests: skipped then consented → not sent, reason kept; withdrawn → skipped "opted out", counted.
* **BR-3** met: list-changed line, focus to Preview, Send off (`message-many-dialog.tsx:56-60,108`); words changed keep today's line; doubt keeps the doubt words with focus on Close and check (challenge m1). Each has a pass and a fail line in the browser check.
* **BR-4** met: new promise line, old sentence gone (both tested). **BR-5** met: `#repeat` still runs first (`service.ts:146`); a retry of the same click → `repeated: true` with the first counts; a new click → 409. **BR-6** met: Sales › Message many lists the send (browser check).
* **M3** met: server and dialog in one PR, so main never says something false.

## Build discoveries (build-notes.md): judged
1. `skippedAs` beside `willSendIds`: **sound.** Without it, a person skipped at the preview who is eligible now has no honest `Eligibility` value to store without a migration (challenge M1 forbids one). Keying every person with what the preview showed is a superset of the brief's key, and the "both or neither" rule is enforced (422, tested and seen in my walk). The no-echo path is stricter (any eligibility change → 409), documented in the file head and the PR.
2. Key check after the re-read: as the brief says.
3. Stale preview labelled "Preview, out of date" with a warning border, not faded: **sound.** It keeps "status in words, never colour alone" (FO-12s BR-10) and passes axe, where opacity failed contrast. Seen at 1440 and 200 %.

## Code (correctness, race, authorisation, tests that fail without the rule)
* Remove the membership check (`service.ts:156`): the join test fails (the echo still matches the key). Remove the key check (`:154`): the "skipped person moved into willSendIds" test fails (it would be a 202). Remove the keep-the-preview-reason branch (`:161`): the "skipped then consented" test fails (recipientCount 3). Each rule's test fails without it (read and reasoned; not run as mutations).
* `audience.ts` gives one row per person (deduplicated by party id), so the `Map` size check at `:156` cannot be fooled by a person with two leads.
* Authorisation unchanged (route key `agent/communication:bulk-send`; Case Officer → 403 in my break pass). No per-row requests; body ≤ 5,000 ids each (5,001 → 422, seen).

## Findings
1. **Nit** · misleading state words · `message-many-dialog.tsx:107`. After a lost answer and then a 409, the doubt notice still says "press Send again (it never sends twice)", but Send is off (`fresh` is null once `again` is set, `:78`). Focus is on Close and check, so the person is not stuck. This follows concept r2 BR-3 literally ("today's doubt words stay"). Fix: in that state (`doubt && again`), drop the "press Send again" clause, as challenge m1 worded it ("…Close and check to see whether your first Send went").
2. **Nit** · integrity claim overstated · `service.ts:103-107`, `build-notes.md` item 1, PR body. The preview key is a plain sha256 of values the client holds, so a client can compute a key for any echo it likes. My break pass did that and got 202. Consent stays safe, because only people eligible now are sent (0 recipients). "A forged echo fails the key" holds for a stale client, not a hostile one. Fix: say so in the comment, or sign the key with a server secret (HMAC) if "never higher than the preview" must hold against a hostile client.
3. **Pre-existing** · stored count is not the preview's · `service.ts:170`. `previewCount` stores the count eligible at the click, not the preview's count (also so on main). So the results cannot show "the preview said 3, 2 went" (AG-2-91 rule 7, "the results show the difference"). The skipped count does show it, and that is tested. The echo now gives the preview's number (`willSendIds.length`). For a later row.

## D1-D20 (out of 5)
D1 5 every BR mapped to a pass and a fail test · D2 5 join, leave and forged echo refused by the server, nothing written · D3 5 no new field, contract unchanged · D4 N/A · D5 5 retry of the same click answers its first send; doubt state holds · D6 4 audit and timeline lines unchanged and still written · D7 N/A (no AI) · D8 5 "To:" line names the list · D9 5 one next action (Preview) with focus on it · D10 4 plain words; Nit 1 · D11 4 refused state said in words and heading; Nit 1 · D12 5 team tokens, warning border · D13 5 keyboard-only, axe clean, 200 % and 1024 px, no sideways scroll · D14 5 team components · D15 5 preview about 90 ms, 409 about 0.4 s · D16 5 server 47/0, browser 67/67, J-36 31/31, rerun by me · D17 simulated only · D18 5 each person shown with their reason; promise line says what Send does · D19 4 Leads → dialog → results → Sales › Message many (QA-894 is separate, out of scope) · D20 simulated only.

## BIC-01..BIC-20 (EXPERIENCE.md §6)
N/A: Message many is a front-office screen, not a case-side one (concept §4b, §6 scope).

## Standards [M] lines touched
Status in words, not colour alone: met (label plus line). WCAG 2.2 AA contrast and keyboard: met (axe, keyboard walk). Field errors on the field: unchanged. No new technology: met. No personal names in records: met on the board ("Client B…E"); the tests reuse the fixture first-name style already on main.

## Questions (left-out work, P-582)
* QA-894 ("No activity for 7 open days") still fails its probe line: out of this row (#5420 Q2).
* Concept, brief, challenge and board were brought in from #5481. If #5481 is still open, the Lead closes it or merges it first, so the same files do not land twice.
* Pre-existing 3: an X-row if the results page should show the preview's number.

## Could not check
A real screen reader, an intended user's unaided walk (D17, D20: the founder's), and state B at plain 1024 px in my own walk (my earlier send put the consenting people over the frequency limit). The browser check covers state B at 375/1024/1440.

**Verdict: Approve** (no open Important).
Reviewer: Approve 5dc4eebdca2a3b5bec0af771283d86fa25b4fd46

## Round 2 (diff only, P-277): 5dc4eeb..028848cedf919ac7bb9f6ef78916de4e3e688c3f

**0 Important, 0 Nit, 0 Pre-existing** (new in this diff). Round 1 had no Important, so there was none to check as fixed. Not a risky PR.

Read only `git diff 5dc4eeb 028848c`: `service.ts` head comment and one line comment, `message-many-dialog.tsx` (lines 27, 59-61, 109), one renamed label in `check_fo12c_bulk.ts:194`, a new browser check line in `check_fo12s_automation_browser.ts:324-330`, and `build-notes.md` item 4. The other files in the diff are the round-1 review records.

### Round-1 findings, as answered
* **Nit 2** (the key is a plain hash, so "a forged echo fails the key" was overstated): **resolved, root cause in the words.** `service.ts:9-12`, the check's label (`check_fo12c_bulk.ts:194`, "a changed willSendIds with the preview's key") and `build-notes.md` item 1 now say it catches an out-of-date or changed echo, not a sender who recomputes it, and why that is acceptable (they hold bulk-send, and consent, quiet hours and the frequency limit are still checked at the click and in the worker). Signing it (HMAC) is left as a question for the tech lead, as I suggested. Accepted.
* **Nit 1** (the doubt words say "press Send again" while Send is off after a lost answer and then a 409): **not taken, with reason** (concept r2 BR-3 and challenge m1 keep today's doubt words, and focus is on Close and check). It is a Nit, so it does not block. I accept the reason. A later wording row can drop that clause.
* **Pre-existing 3** (`previewCount` stores the count at the click): deferred to a later row, as Pre-existing allows.
* **Break minor 2** (at 375 px the list-changed line is out of view): **fixed, root cause.** `message-many-dialog.tsx:61` scrolls the reason line into view (`block: "nearest"`) in the same effect that moves focus. The ref is on the line only when it renders (`stale && !doubt`), so in the doubt state and on a confirmed non-409 error it does nothing, which is correct. New check line `check_fo12s_automation_browser.ts:324-330`: at 375×900, after Enter on Send, the line's box is inside the window. I reasoned that this test fails without the fix (the breaker saw the line out of view at 375×800), but I did not run it as a mutation, because that needs a rebuilt shared `web/dist`.

### What I ran (isolated copy rev2_f1 :4698, never :4400; live AI off, US$0; stopped after)
* `tests/check_fo12s_automation_browser.ts 4698`: **68/68** (the new 375 px line passes).
* `tests/journeys/j_36.ts rev2_f1 4698`: **31/31**.
* I did not rerun `check_fo12c_bulk.ts`. Only one test label changed in this diff, and the builder reports 47/0.

### Journey score (reviewer role, the one score for this check)
**9.5 / 10, pass, unchanged** (`journey-test-reviewer-2026-12-06.md`, round 2 note). "Accessibility and screen sizes" now also holds at 375 px. "Feedback and state" stays at ½ because of Nit 1, which was not taken (with a reason).

### Could not check
The fix walked by hand at 375 px (only the browser check covers it). A real screen reader. D17 and D20 (an intended user's unaided walk: the founder's).

**Verdict: Approve** (no open Important).
Reviewer: Approve 028848cedf919ac7bb9f6ef78916de4e3e688c3f
