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
* `tests/check_ir9_plain_words.ts` passes: a text scan of the web app finds no "Expat Ready"; the Ready to file list shows every server sentence through `plainWords` with a "Must fix" tag; an Activity line has no raw `lastSignInAt` and no case id; the terms version reads "15 Nov 2026"; a pass and a fail per rule (19 checks, exit 0).

Mutation: the case-id rule in `plainSummary` removed -> `tests/check_ir9_plain_words.ts` fails (2 checks: "no activity line's sentence names a case by its id", "(Must fix), never (CRITICAL)"; run here, 12 passed, 2 failed)

## Checks and results
* `npx tsx tests/check_ir9_plain_words.ts`: 19 passed, 0 failed (exit 0) at ae48d1d.
* `run-suites.sh --changed origin/main..HEAD` selects every browser suite (render.ts is in the shared platform module), and here it hit the 90-minute limit while rebuilding the web bundle, so per `/next` §4 the suites of the touched files ran by their usage lines, each on its own isolated copy: `check_aud4s_activity_log_browser.ts` 63/63 (exit 0); `check_aud4_firm_log.ts` 33 passed, 0 failed (exit 0); `check_aud_values.ts` 14 passed, 0 failed (exit 0); `check_fo3s5_calendar_browser.ts` 24/24 (exit 0); `check_bk4a_browser.cjs` exit 0; `check_pf5s1_signup_browser.ts` 54/54 (exit 0, after e2b4935); `check_c76_ready_browser.ts` 51/53 on the first try (its refusal-list checks compared the server's raw "CRITICAL: …" words; fixed in d773ab1 to read them as the screen shows them, "Must fix: …"), then 53/53 (exit 0) on a fresh copy. The PR's GitHub check runs the rest.
* `graph.mjs --check`: exit 0 (G1 0, G2 0, G4 0, G5 0) · `count-any.mjs --against origin/main`: 413 explicit `any`, the same as the base.
* Walk at 1440 px: the Activity log was walked by `check_aud4s_activity_log_browser.ts` (a line opened, the raw fold, Export CSV; 63/63). Ready to file is walked by c76 (53/53). No hand walk yet: qa's own walk is the gate for the second track.

Duplicate check: searched BACKLOG.md (IR-9 is on lead/2026-12-07, PR https://github.com/expat-ready/xpatready/pull/5582; no other row on these strings) and history/BACKLOG-done-*.md, open PRs (none touching "Expat Ready", "CRITICAL:", lastSignInAt or the terms version), main's code and qa/BUGS.md; none.
Docs read: none (no new library API; `Intl` date formatting as already used in `billing-contract.ts`)
Card: `api/src/platform/MODULE.rows/IR-9.md` (Entry points `plainChange`, `plainSummary`; Tests `check_ir9_plain_words.ts`).

On the demo: sign up (Country: "ExpatReady is for Canadian immigration work", terms "version 15 Nov 2026"); a case's Ready to file list (a red "Must fix" tag, no "CRITICAL:"); My account → Activity log (open a sign-in line: "Last sign-in: (empty) → … UTC"; case lines read "on a case").
Cost: US$0 (live AI off, no paid call, no priced button). Context share: about 30%.

## Questions for the tech lead
1. **Branch:** this session's harness names `claude/dreamy-fermat-ex7w8l` as its branch; per the brief ("one fresh branch from origin/main") this row is on `claude/screens-ir9-plain-words`. Recommended: keep it.
2. **Case ids elsewhere:** other screens (a case's own history) may still show "case a85ee27a" sentences from the same stored lines; this row fixes the Activity log only, as the brief names. Recommended: a later row if the IR walk finds one.

Review rounds (Opus, `screens/ir-9/review.md`): round 1 Changes on 741fadc67d (3 Important: c76 compared raw words, passed and refused critical lines lost the tag, the CSV export lost detail; 2 Nit), each fixed in 12e6e32 with a check; round 2 Approve on 12e6e32fdc; round 3 (asked for by Lead 45 on this PR; CodeQL alert #170, a regular expression that could backtrack exponentially, fixed in ae48d1d with a check over 50,000 capitals) Approve, 0 Important. round 4 (c76's two refusal-list checks, d773ab1, test only) Approve, 0 Important. Then CI shard 13 failed `check_pf5s1_signup_browser.ts` PF-5s1 DW1 twice on 085e367 (Lead 46's comment): the check looked for the stored terms version "sample-2026-11-15", which the sign-up page now reads "15 Nov 2026" as this row asks. The wording change is intended, so e2b4935 makes the check look for each current version as the page shows it (`versionWords`); the page is unchanged. `check_pf5s1_signup_browser.ts` on a fresh isolated copy: 54/54 (exit 0). A fresh Opus reviewer (diff only, d773ab1..e2b4935) approved it with 0 Important. Commits after e2b4935 are records only (this body file and review.md).

Fresh reviewer: Approve e2b49350d47657d1917fb028782fa6b419617136

Reviewer: Approve e2b49350d47657d1917fb028782fa6b419617136

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKou6Dn5rDxoGYsJ8Azx
