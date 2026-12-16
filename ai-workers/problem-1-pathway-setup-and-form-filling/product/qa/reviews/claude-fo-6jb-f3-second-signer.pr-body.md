Title: test(FO-6jb-f3): j_54 on BoldSign — the second signer clicks their own empty signature box, not the first signer's signed one

**FO-6jb-f3 (Lead 53, 7 Dec 18:5x IST), runtime lane, tests only (`studio/tests/journeys/j_54.ts`). No app code, no schema, no contract.** Live AI off, US$0.

## Why
walks-boldsign [47825035106](https://github.com/expat-ready/xpatready/actions/runs/47825035106) on main 38064eb3a gave j_54 11 PASS · 10 FAIL · 1 HELD. Attempt 2 (the founder's "Re-run failed jobs") failed the same way, so it is not a flake. W2 (the client, the first signer) passes, because #5747 works. **W3 (the firm, the second signer) and W7 signer C (also second) fail** with "vendor page not finished (clicked: … signature box, signature box, …)".

From the recording (artifact 16062198451, traces 2 and 4): a second signer's BoldSign page also shows the first signer's box, already signed (`<g role="button" aria-label="Required Signature Applied">`, at y 628). That box comes first in the page, before this signer's own empty box (`aria-label="Fill Required Signature Field"`, at y 568). The `signature box` locator took `.first()`, so it clicked the signed box about 140 times in 3 minutes, and the signature dialog never opened. On the first signer's page (traces 1 and 3) only that signer's own "Fill Required Signature Field" box is there.

## What changes
* The click loop first clicks a visible `[role=button]` whose aria-label holds "fill" and "signature": this signer's own empty box.
* The old wide match stays as a fallback, minus signed boxes (`[aria-label*="applied"]`) and BoldSign's frame lines (`[class*="frame"]`).

## Checks
* The locators were checked in Chromium against markup copied from the trace. On the second signer's page, in the trace's order, both the new locator and the fallback pick the empty box. On the first signer's page the new locator picks their own box.
* Stand-in rail: unchanged (that path never calls `signBoldSignPage`).
* **Done when:** walks-boldsign dispatched on this branch is green (j_54 W1-W9 on BoldSign), then on main. qa then scores R1.54 from the main run and closes QA-879.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKouHHHxC6ri79gRyHxR
