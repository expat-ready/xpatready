Title: screens: IR-9 — plain words pass: "Must fix", ExpatReady, Last sign-in, no case ids in the Activity log, terms version "15 Nov 2026"

**IR-9 (Lead 44's brief via the founder desk; second track, investor-ready audit 7 Dec §5 row 9, draft PR https://github.com/expat-ready/xpatready/pull/5503).** No migration; no shared contract changed (the server's readiness words and stored audit lines are unchanged: the screens and the Activity log's read say them plainly).

## Explainer
What changed: five old strings a person saw on the main path now read in plain words.
* Ready to file (`web/src/runtime/readiness.tsx`): a critical line has a red **Must fix** tag and its sentence without "CRITICAL:" in capitals; a passed one reads "(Must fix)". New helper `web/src/runtime/plain-words.ts`.
* Brand: every "Expat Ready" in the web app reads **ExpatReady** (sign up's Country line, the invitation, page titles, the sign-in picker's group, billing's Trial tip, the calendar hints).
* Activity log (`api/src/platform/audit/firm-read/render.ts`, the firm's read only): a code-named field reads as words (`lastSignInAt` → "Last sign-in", other camelCase split into words), a stored time reads "6 Dec 2026, 18:17 UTC", and a line's sentence never names a case by its id ("on case a85ee27a" → "on a case"; the case stays in the raw detail and the export's Case column). The raw before and after under the line's Raw fold are unchanged.
* Terms version: "sample-2026-11-15" reads **15 Nov 2026** on sign up, the terms gate and Terms accepted (`versionWords` in `terms/contract.ts`); the stored version (what an acceptance records) is unchanged.
Why: the audit's top-10 fix 9: internal words on screens an investor walks.
What could break: a browser test that pinned "Expat Ready" (three updated: `check_bk4a_browser.cjs`, `check_fo3s5_calendar_browser.ts`, `j_43.ts`); a test pinning an Activity-log sentence with a case id or a camelCase field (none found; `check_aud4_firm_log.ts` DW7's "firm.time_zone: …" is kept as is).

## Plan
1. Find each string's source (done). 2. Fix at the screen or the firm-log read, never the stored data or the migration (done). 3. `check_ir9_plain_words.ts` (done). 4. Suites for the changed files, walk at 1440 px, reviewer (Opus), staged Approve line.

## Done when; stop after 3 tries on any failing step
* `tests/check_ir9_plain_words.ts` passes: a text scan of the web app finds no "Expat Ready"; the Ready to file list shows every server sentence through `plainWords` with a "Must fix" tag; an Activity line has no raw `lastSignInAt` and no case id; the terms version reads "15 Nov 2026"; a pass and a fail per rule (14 checks, exit 0).

Mutation: the case-id rule in `plainSummary` removed -> `tests/check_ir9_plain_words.ts` fails (2 checks: "no activity line's sentence names a case by its id", "(Must fix), never (CRITICAL)"; run here, 12 passed, 2 failed)

## Checks and results
* `npx tsx tests/check_ir9_plain_words.ts`: 14 passed, 0 failed (exit 0).
* `run-suites.sh --changed origin/main..HEAD`: RESULT_SUITES
* `graph.mjs --check`: RESULT_GRAPH · `count-any.mjs --against origin/main`: RESULT_ANY
* Walk at 1440 px: RESULT_WALK

Duplicate check: searched BACKLOG.md (IR-9 is on lead/2026-12-07, PR https://github.com/expat-ready/xpatready/pull/5582; no other row on these strings) and history/BACKLOG-done-*.md, open PRs (none touching "Expat Ready", "CRITICAL:", lastSignInAt or the terms version), main's code and qa/BUGS.md; none.
Docs read: none (no new library API; `Intl` date formatting as already used in `billing-contract.ts`)
Card: `api/src/platform/MODULE.rows/IR-9.md` (Entry points `plainChange`, `plainSummary`; Tests `check_ir9_plain_words.ts`).

On the demo: sign up (Country: "ExpatReady is for Canadian immigration work", terms "version 15 Nov 2026"); a case's Ready to file list (a red "Must fix" tag, no "CRITICAL:"); My account → Activity log (open a sign-in line: "Last sign-in: (empty) → … UTC"; case lines read "on a case").
Cost: US$0 (live AI off, no paid call, no priced button). Context share: about 30%.

## Questions for the tech lead
1. **Branch:** this session's harness names `claude/dreamy-fermat-ex7w8l` as its branch; per the brief ("one fresh branch from origin/main") this row is on `claude/screens-ir9-plain-words`. Recommended: keep it.
2. **Case ids elsewhere:** other screens (a case's own history) may still show "case a85ee27a" sentences from the same stored lines; this row fixes the Activity log only, as the brief names. Recommended: a later row if the IR walk finds one.

Reviewer: STAGED_REVIEW

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKou6Dn5rDxoGYsJ8Azx
