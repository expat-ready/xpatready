# Review: QA140-RELEASE-NUMBER (round 1)

Branch `claude/screens-release-number`, head `52eb40ccf1218979797359047901f615241b06b6`, diff `origin/main...52eb40cc`.
Row: BACKLOG QA140-RELEASE-NUMBER, decision P-1024 (one release number: the pack's, everywhere), bug QA-140.
Reviewer: a fresh context that did not build it. Not risky (REVIEW.md §5): no money, permission, schema, migration or CI.
Fix PR: **root cause** for the case check tab (the server names the run's release with the shared `releaseLabel`;
the page no longer formats the internal counter). The "Open a case" dialog (`cases.tsx:298`, `:304`) is left to
PR #6885, as agreed; not counted here.

**1 Important, 1 Nit, 0 Pre-existing**

## Findings
1. **Important** · claim the tests do not prove ("test proves nothing") ·
   `api/src/assessments.ts:151`, `web/src/runtime/eligibility-scores.tsx:69,73`, `tests/check_cs106c_case_scores.ts:286`.
   The PR says "From the lead (Release N, date)" and each lead result now use the pack's number, and the row's
   Done-when says "wherever the case names its release". No test checks it: `check_qa140_release_number.ts` opens
   a case with no prospect, so `fromLead` returns null and `[data-from-lead]` never shows (no test anywhere reads
   `data-lead-release` or `from_lead.results[].release_label`); the CS-106c regex `/From the lead \(Release \d+, …\)/`
   accepts any number, internal counter included. Mutation by reading: putting back `release_label: \`Release ${r.version}\``
   at `assessments.ts:151` (or `{r.version}` at `eligibility-scores.tsx:69/73`) keeps both tests green.
   Fix: in the QA-140 test, give the case a lead on the pack-moved release (the CS-106c lead set-up through FO-15b's
   own service), then assert the API's `from_lead.results[0].release_label === want` and that the h3 and every
   `[data-lead-release]` read `want` and never the internal counter, at 1440 and 375 px; run that mutation and record that it FAILS.
2. **Nit** · fallback to internal counter · `web/src/runtime/eligibility.tsx:171`.
   `c.release?.label ?? \`Release ${c.pin.release_version}\`` prints the internal counter, in the new capitalised words,
   if `release` is ever missing. The staff case view always sends it (`api/src/runtime.ts:532`), so it is dead today;
   cleaner as `c.release?.label ?? ""` (or make `release` required on `CaseInfo`).

## What holds (checked)
* Every run path now carries `release_label` from the pin's release with its pack row: POST (`assessments.ts:193`,
  `release` = `c.pins[0].release`, which `REACHED` loads with `packVersion`, `runtime.ts:98`), list and one-run and
  override/review reads through `fresh` (`:291-292`; the list is filtered to the case's pins, so `ran` is found).
  The stored `packVersion` is untouched (test asserts it). One `findMany` for lead releases, no per-row request.
* Other case-side places that name a release already use `releaseLabel` (case header pill `runtime.ts:532`,
  release-update notice `release-context.ts:58`, next-stage `case-stages.ts:172,202`, checklist `case-checklist.ts:249`,
  case prepare `case-prepare.ts:359`). No other case page prints `release_version`/`packVersion` (grep of `web/src`).
* Test run on an isolated copy (`isolated.sh qa140r 4487`): **24/24, exit 0**; the copy reproduced QA-140 naturally
  (pack 3, internal 2), so the "never prints the internal counter" checks are live. The run-line mutation the PR
  records (18/24) is credible from the assertions at test lines 52-58, 82-86.
* axe 0 on the case page and the case check tab at 375 and 1440 (test), and at 400 and 1024 (my walk).
* `graph.mjs --check`: G1 0, G2 0, G4 0, G5 0 (G3/G6 counts are repository-wide, not this diff).

## Concept and standards (scope: the row's "Touch" line)
| Check | Result |
|---|---|
| Case header names "Release N" (pack) | Met: "Release 3 (as Configuration author)" pill, test + walk |
| Case check tab line | Met: "Visitor visa · Release 3 · rules as at …" (screenshot 1024) |
| Each case check run line | Met: "Run by Case officer · 14 Dec 2026, 01:32 · Release 3" |
| From the lead block | Code right; **not proven** (finding 1) |
| Words per PRODUCT.md (capital "Release N", the Studio's own) | Met |
| axe 0 at 375 and 1440 | Met (test) |
| Keyboard-only run of the case check | Met: Tab to "Run case check", Enter, run line reads "Release 3" |
| No sideways scroll at 400/1024/1440 | Met |
BIC-01–BIC-20 (EXPERIENCE.md §6 scorecard) and D1–D20: unchanged by a words-only fix on one existing tab; not re-scored
(N/A for this row). D17 and D20: simulated only.

## Journey score
**9/10** (pass), the one journey score for this check: `journey-test-reviewer-2026-12-14.md` beside this file.

## Questions (left-out work, P-582)
* QA-140 closes only with PR #6885 (the "Open a case" dialog). Agree with the PR: qa closes QA-140 after both merge, one walk.
* Pre-existing, not a case page: the audit line at `api/src/case-stages.ts:277` says "on release ${rel.version}" (internal
  counter) in the admin audit log. Out of this row's Touch line; the Lead may want a row if audit text follows P-1024.

## Could not check
A real screen reader; an intended user's unaided walk (D17/D20, the founder's); the From-the-lead block in a browser
(no lead on my copy, which is finding 1's point).

**Verdict: Block** — fix finding 1 (a failing-then-passing test for "From the lead"), then round 2 (diff only).

Reviewer: Changes 52eb40ccf1218979797359047901f615241b06b6

# Round 2 (diff only, P-277)

Diff `52eb40cc..246abeaa7b48404a35dc4adcaa2fd711acac85fd`: `tests/check_cs106c_case_scores.ts` (+2 checks, heading regex
pinned), `web/src/runtime/eligibility.tsx:171` (fallback), the PR body, and my round-1 files. Nothing raised outside it.

**0 Important, 0 Nit, 0 Pre-existing**

## Earlier findings
1. **Important 1 (From the lead untested): fixed, root cause of the gap.** `check_cs106c_case_scores.ts:256-262` reads the
   lead result's release from the database (pack number and internal counter) and requires every API
   `from_lead.results[].release_label` to equal `Release <pack>`; `:294` pins the heading to `From the lead (Release <pack>, date)`;
   `:295-297` requires every `[data-lead-release]` to read `Release <pack>` and the block text to hold no `Release <internal>`.
   Cannot pass empty: `leadPack > 0` fails when there is no lead result or no pack (`coalesce(…, 0)`), `leadPack !== leadInternal`
   fails if the copy cannot tell the two apart, `fl?.results?.every` is falsy with no `from_lead`, and `leadLines.length > 0`.
   The heading and lines both render `release_label` (`eligibility-scores.tsx:69,73`), so an API or page regression is caught.
   Rerun on my own copy (`isolated.sh cs106c2 4479`, never :4400): green **48 passed, 0 failed, exit 0**. Mutation
   (`release_label: \`Release ${r.version}\`` in `fromLead`, `assessments.ts:151`): **45 passed, 3 failed, exit 1**, the API line
   (`leadPack 4, leadInternal 3, labels ["Release 3"]`), the heading and the lead lines. Restored (`git status` clean), copy stopped.
2. **Nit 2 (fallback to internal counter): fixed.** `eligibility.tsx:171` is now `c.release?.label ?? ""`.

## Journey score
Raised to **9.5/10** (pass): "Correct data" now 1, the From-the-lead block proven in the browser by the test above;
"Trust and sources" stays ½ (demo chrome 403, not this diff).

The audit-text question (`case-stages.ts:277`) is in the PR body's Questions for the tech lead; not a finding here.

**Verdict: Approve** (no open Important).

Reviewer: Approve 246abeaa7b48404a35dc4adcaa2fd711acac85fd
