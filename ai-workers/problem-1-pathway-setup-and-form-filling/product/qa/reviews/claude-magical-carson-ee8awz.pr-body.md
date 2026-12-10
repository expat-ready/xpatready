Item: none (records). Shaping session **S2** of compressed plan v2 (P-991). Scope: Must · Investor demo & team-code comparison (17) + Production deploy & outside accounts (19). Batches 1 and 2 merged as #6259 and #6311.

**Batch 3 of 3 (the last)**: 6 rows in a new table in BACKLOG.md, "Shaped by S2, batch 3", placed after batch 2 and before S1's section.

| Row | CR | Area | Size | Note |
|---|---|---|---|---|
| D6-54 | CR-719 | runtime (dependencies) | S | outside clock: aws-cdk-lib 2.278.0 (newest on npm, 10 Dec) still bundles minimatch 11.0.9 (`deploy/cdk/package-lock.json:253-255`); the row waits for a release with ≥ 11.0.10 |
| DD-3 | CR-713 | runtime + deploy | **L** (register: M) | compiled image, no tsx or dev packages; needs a build tsconfig (today `noEmit`) and a separate migrate stage for the prisma CLI |
| DD-5 | CR-714 | qa + deploy (staging) | M | load test only: the restore drill is PF-8rc's (`deploy/RUNBOOK-restore.md`: "PF-8rc (the cloud drill, not run yet)"); k6 goes through the STANDARDS §1 gate first |
| PF-4pcog | CR-717 | runtime + deploy | M | `client-identity/activation.ts:79` still refuses every non-local client token on main; identity path, so the Lead reads first (P-823) |
| D6-nit | CR-720 | records | 0 | already right in the kept record: `qa/reviews/claude-focused-lovelace-gs4bck.pr-body.md:14` reads "10.2.6, 11.0.8" |
| CMP-REPORT | CR-842 | Lead | S | private one-pager from CMP-DATA; public git gets only a pointer line |

**Also in this PR** (Copilot on #6311, fixed in place, not pushed there because it was queued)
* DEMO-REHEARSAL's touch list: the doubled "a new qa report" is gone.
* PROD-0: the row names both dates. Compressed plan §4 says Thu 10 Dec 18:00; checklist item 0 and CR-721 say 11 Dec 18:00. The earlier date holds.

**Checks run on this head**
* `tools/check-docs.sh` exit 0.
* `task-spec.py PF-4pcog` exit 0.
* `records-only.sh` says yes.
* `names-check.sh` passes.

## Questions for the tech lead
1. **Focus lines.** DD-3, DD-5, PF-4pcog and D6-54 are production-deploy rows. Recommendation: add them to the R1.1 line beside PF-PRD1, so a builder brief passes `focus-check.py`. The `task-spec.py` id question from batch 2 (#6311, Q1) still applies to DD-3, DD-5 and D6-54.
2. **DD-3's size and order.** L rather than M. Recommendation: build it on staging before PROD-11 (the first production deploy), so production starts on the compiled image. If it can't land by Mon 14 Dec, production starts on today's image and DD-3 follows; that path also works.
3. **PROD-0's date in the checklist.** Recommendation: change checklist item 0 to Thu 10 Dec 18:00 IST, to match plan v2 §4 (a shaper does not edit it).
4. **D6-nit.** Recommendation: mark CR-720 done from the line cited above. No GitHub edit is needed (a lane cannot PATCH a merged PR body anyway).

## Scope S2: done
* **Shaped (22 rows):**
  * Batch 1: IR-2, IR-4, IR-7, IR-2c, IR-2d, IR-13, PL-6, PL-14.
  * Batch 2: IR8-PIN-CHECK, TRUST-N1, DEMO-DATE, DEMO-SCRIPT, DEMO-REHEARSAL, A395, CMP-DATA, PROD-0.
  * Batch 3: D6-54, DD-3, DD-5, PF-4pcog, D6-nit, CMP-REPORT.
* **Founder steps, not shaped (14 rows):**
  * DEMO-RECORD (CR-839)
  * TRK-8D-73 (CR-718)
  * PROD-1 to PROD-10 (CR-722 to CR-731)
  * A602 (CR-733)
  * P-959 (CR-735)
* **Already Ready or in flight in the register:** STAGING-DOMAIN, DEPLOY-ENV-PRECHECK, PROD-11, A606-3, N-LIFT, IR-2b, IR-12, IR-14.

Not labelled: the current Lead reads and labels each batch.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJqinQNRQAFEmbqxySZ
