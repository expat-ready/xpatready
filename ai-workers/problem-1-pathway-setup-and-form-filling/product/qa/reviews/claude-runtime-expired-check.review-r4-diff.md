# Review r4 (diff only): PR #7008, claude/runtime-expired-check

Scope (REVIEW.md §6, P-293: a push after Approve gets a diff-only review of that push, and it counts as a round): `git diff c7f83a05ab..0fa8ef0241` only. The previous Approve named c673409fa5 (fresh reviewer, `claude-runtime-expired-check.review-r3-fresh.md`). c7f83a05ab added only records after that. Nothing outside this diff is raised.

**Summary: 0 Important, 0 Nit, 0 Pre-existing.** The push fixes CI `fast` (LR-138: an added app-code line that cuts an ISO timestamp to a day needs a `// utc-day: <why>` reason). It adds that reason as an end-of-line comment to two lines in `prototype/studio/api/src/front-office/compliance/identity/service.ts`. This fixes the root cause of the failure, because the gate asks for a stated reason and the reason given is true.

## Checks
1. **The reason is true.** `prisma/schema/front-office-compliance.prisma:121` declares `documentExpiry DateTime? @map("document_expiry") @db.Date`. Prisma returns a DATE column as midnight UTC, so `toISOString().slice(0, 10)` gives the stored day. Every `inDate(` caller in `api/src` passes `documentExpiry` (service.ts:77, :182, :230). Line 182 can also pass a string, and the string branch does not slice. So the comment on the `inDate` line (service.ts:71) is accurate.
2. **Only comments changed, so behaviour cannot change.** I removed the trailing `\s*// utc-day:.*$` from the file at 0fa8ef0241 and diffed it with the file at c7f83a05ab: they are byte-identical. Both comments come after a complete statement or property: line 71 ends in `;` and line 230 ends in `,` inside the object literal. They comment out no code.
3. **The gate passes.** `python3 -I …/product/tools/utc-day-check.py $(git merge-base origin/main HEAD)` gives `ok utc-day: no added app-code line cuts a timestamp to a day (b98370b0e5..HEAD)` and exits 0.
4. **Typecheck and the qa612 suite (optional): not run.** `node_modules` is not installed in this copy. Check 2 shows the change is comment-only, so it cannot affect the typecheck or the tests.

## Journey test
Not re-run. The push changes only comments, so the screen behaves the same as at the reviewed head. The journey score from the earlier rounds of this PR still stands.

Verdict: Approve (0fa8ef02412b8f505abb5d097e388ea83826be6c)
