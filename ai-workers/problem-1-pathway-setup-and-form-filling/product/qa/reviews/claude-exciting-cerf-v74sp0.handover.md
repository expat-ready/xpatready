# Hand-over: claude/exciting-cerf-v74sp0 (expat-ready/xpatready#5293, PF-4bp concept r2.1 and part 1)

6 Dec, for Lead 37/38 and the account switch. **Done; waiting only on others.**
* Head d5a531b936 approved by a fresh reviewer, plus one records-only commit (this file, the line, the review).
* Part 1 is a pin test. Staging's staff pools already take passkeys with relying party staging.lab.expatready.com, which covers app.staging.lab.expatready.com.
* The concept is challenged and revised (r2.1).
* Checks: CDK 239/239 pass, synth exit 0, no conflict with main c94cd8adcb, PR checks green.

**Next steps (not this lane's tools: its PR edit and its PR comment were both refused):**
1. The desk replaces #5293's title and body with `claude-exciting-cerf-v74sp0.pr-body.md` (step 0 in `.pr-comments.md`).
2. The Lead posts line 5, `Fresh reviewer: Approve cbf118dd22…` (main merged once for QA-887 at Lead 38's word; merge-only re-review approved). The ready-opener then marks the PR ready.
3. The desk asks the founder line 1 (where "Add a passkey" lives; recommendation: Profile only).
4. Lead 37 answers lines 2-3: the second client, the local check, three PRs, and part 1 done with the pin.

**Then:** part 2 (API and the second client) waits for those answers and the founder's look. A fresh lane runs `/next screens PF-4bp part 2`.

**6 Dec ~15:00 IST, Lead 38's take-over lane:** QA-887 is already merged in (cbf118dd22); no second merge (no conflict with main 4021e1d77c, P-270). Checks on 8d179eb580: none red (draft: guard, pr-rules, lint, CodeQL green). CDK 239/239, synth exit 0. Diff-only round 3 approved (records only). Staged for the Lead: line 5a, `Reviewer: Approve 8d179eb580dbe7ab5f4ebe11a1abffc72496963f`. No AWS deploy needed for part 1. Still open: steps 1-4 above (the PR body, the founder's question, the Lead's answers).
