# Review round 1: claude/screens-conflict-words @ 5b0aecd551b758ebfcf03030c9409d49376ce861

Row CONFLICT-PANEL-STATUS-WORDS (QA-1363, Major, Film 1 scene 3; R1.80). Against origin/main 74ef5a2c38. Fresh reviewer
context (did not build it). REVIEW.md rules: tags Important / Nit / Pre-existing. Not a risky PR (no money, permissions,
schema, CI): web words only.

**0 Important, 2 Nit, 1 Pre-existing**

## What the diff does
* `web/.../conflict/contract.ts:41-50`: `CLEARANCE_WORDS` (one sentence per gate code) and `clearanceWords(c)` (the map's words, else `c.detail`).
* `web/.../conflict/conflict-panel.tsx:34`: `ConflictStatus` shows `clearanceWords(list.clearance)`; tone (CANNOT_ACT danger, else warn) and `data-conflict-status` unchanged.
* The map covers every code `clearance()` can raise (`api/.../conflict/gate.ts:91-94`: REQUIRED, UNCONFIRMED, CANNOT_ACT, STALE); the disclosure and consent codes (`gate.ts:108,118`) are not from `clearance()`, so the fallback is only a safety net. API texts are unchanged (`git diff --stat` shows no api file). Root cause for the panel: fixed at the screen layer as the row asks (the API sentence stays for the audit and other readers).

## Evidence I ran (own isolated copy `rv1363` :4491 from this SHA, golden reset PASS, stopped and dropped after; never :4400; US$0)
* `node tests/qa/check_qa1363_conflict_words.cjs 4491`: **12/12 PASS** (owner 1440 and 390, staff 1024; recording on). Panel before: "Record a conflict-of-interest check for this client first: no retainer is sent and no client is made without one."
* My own walk (`scratchpad/js/walk.cjs`), two fresh prospects, recording **on** at 1440 and **off** at 1024: the panel's words are the same both ways. Keyboard only: Run a check (Enter) › "Conflict: the firm cannot act" (Space) › Save check (Enter) › panel `CONFLICT_CANNOT_ACT`: "The conflict check recorded a conflict: the firm cannot act for this client, so no retainer is sent and no client is made." with the danger (red) edge (shot `rshots/rv-on-1440-cannot-act.png`). No legal tag, no build note.
* axe WCAG 2.2 A/AA on the panel: 0 violations. 200 % zoom at 1024 (512 CSS px viewport): no sideways scroll. No console or page error.
* Word check against the gate: each new sentence says what the gate does (refuses Send/Convert), nothing promised that the code does not do; UNCONFIRMED and STALE keep the API's own words.

## Findings
1. **Pre-existing** — `web/.../conflict/conflict-panel.tsx:205` (`ConvertConflictNote`, `title={c.detail}`). Bug class: internal note on a firm screen (EXPERIENCE §5). On the same prospect page, the Convert dialog still reads "…without one (our rule on Code SOR/2022-128 s. 5, 15; Unconfirmed: no counsel)." and, after a cannot-act result, "…cannot act in (Code SOR/2022-128 s. 15(2), 16(1); Unconfirmed: no counsel)." (seen on my copy, recording on and off; shots `rv-*-convert*.png`). The diff did not cause it and the row scopes "ConflictStatus only"; the Convert dialog is not on Film 1's path (QA-1363 retest report, "Not tested"). Judged acceptable as out of scope, **not** an Important. Note for the follow-up: the PR body's reason (check_fo13s_conflict_browser.ts:162 asserts those words) does not hold: that assertion is the "list cannot load" break, where the conflict list returns 500, `ConvertConflictNote` renders nothing and the words come from the server's 409. So `title={clearanceWords(c)}` at :205 is a one-line fix that keeps that test green. Fix: a follow-up Minor row (see Questions).
2. **Nit** — `tests/check_fo13s_conflict_browser.ts:95`, label "the status is the gate's refusal, word for word". Bug class: stale test wording. The status is no longer word for word; the regex still passes only because the plain sentence keeps the same opening. Fix: "the status is the gate's refusal in the firm's words".
3. **Nit** — test gap for the other three codes. Bug class: claim not proved by a test (low risk: a constant map). `check_qa1363_conflict_words.cjs` reads only the REQUIRED status; no browser check reads the CANNOT_ACT panel words, which was the other tagged sentence the row names. I walked it by hand (above) and it is right. Fix (optional): add `!/SOR\/2022|no counsel/` to an existing CANNOT_ACT step, or a unit line asserting every `CLEARANCE_WORDS` value is free of the BAD patterns.

## Journey test (reviewer role, the one score for this check)
Journeys: J1 Owner opens a new prospect and reads the Conflict check before any check (main, film scene 3); J2 Owner records "cannot act" by keyboard and reads the panel; J3 same with recording off at 1024 and 200 % zoom; J4 Staff 1024 before/after (via the QA-1363 check); J5 Owner opens Convert before and after (step across the boundary).

| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | J1-J4 complete; check 12/12 |
| Next step obvious | 1 | "Record a … check first" beside "Run a check" |
| Plain words | ½ | panel plain; Convert dialog on the same page still shows the legal tag (finding 1) |
| Feedback and state | 1 | status code and danger/warn tone per code; "Conflict check recorded." toast |
| Correct data | 1 | API `clearance` codes match the panel's `data-conflict-status` before and after |
| Error recovery | ½ | not re-walked by me (builder: fo13s 41/41 includes the failing-list break) |
| Accessibility and sizes | 1 | axe 0 on panel, keyboard path, 1024/1440/390, 200 % no sideways scroll |
| Speed | ½ | no wait noticed; not timed against STANDARDS §9 |
| Visual quality | 1 | `rv-on-1440-cannot-act.png`: one sentence, fits one line at 1440 |
| Trust and sources | 1 | no internal tag on the panel; citations stay in code and API |

**Score 8.5/10, pass** (no 0). To raise: fix finding 1 (plain words), time the panel load (speed).
Could not test: a real screen reader; an intended user's unaided walk (D17/D20 stay with the founder); the film recorder itself.

## Questions (left-out work, P-582)
* Lead: add a follow-up Minor row "CONVERT-NOTE-WORDS": `ConvertConflictNote` (`conflict-panel.tsx:205`) uses `clearanceWords(c)`; and decide whether the server's 409 sentence on a refused Convert/Send (gate.ts:18, :20, shown when the list cannot load) should also lose its tag at the API, with the citation kept in the code comment.

Reviewer: Approve 5b0aecd551b758ebfcf03030c9409d49376ce861
