Title: records: post-110 plan — work split by track and wave, check flow upgrade, names, repository clean-up, 5 founder decisions (founder ask 10 Dec)

Records only (one design/ file and this body). No app code, no pipeline or gate file; nothing moved, renamed or deleted. US$0. The current Lead labels it after reading the diff (P-385).

## What and why
Founder, typed 10 Dec ~05:4x IST via Founder desk 22: "after the 110, divide everything, have a clear plan, upgrade our Release 1 check flow; if we need to change any names, and when we do the clear repo clean-up, identify all of that; guide me and recommend".

`product/design/post-110-plan.md`, one page first, then:
1. **Work split** of the completion register (PR #6216 head 6447a254db) by its nine tracks: 553 open, 246 essential, 38 in the demo set; owners and four waves (W0 110 today; W1 decide and tidy to Mon 14 Dec 11:00; W2 demo, rehearsal 17 Dec, video Fri 18 Dec; W3 essential build to the 15 Jan freeze; W4 harden to 28 Feb, launch 12 Mar).
2. **Check flow upgrade** U1–U10: golden journeys on every merge batch, nightly Works re-walk, staging canary, RC freeze, production readiness review, protected production environment, AI eval, weekly DORA, builder-action pilot; each cites its official source (GitHub docs, AWS Well-Architected and CloudWatch, DORA, Google SRE, Claude Code docs). Measured reason: 3 of 15 batches failed (20%, bar 10%).
3. **Names** N1–N11 old → new with blast radius (e.g. the long problem-1 path: 391 live files; prototype/studio: 935 live files; none on screen).
4. **Clean-up**: stage A Sat 12 Dec (records to private, test media out of the tree, unused experiments): 1,755 files, 64.8 MB of 315.7 MB tracked (21%); stage B (folder move and rename) Sat 19 Dec, after the demo.
5. **Five founder decisions** D1–D5, each with a recommendation.

## Checks
All counts are by the three `python3 -I` commands in §7 of the doc, re-run from main eaa1265177 and the register commit: each exits 0 and prints the numbers in the doc. No personal names. Unmeasured items say "not measured".

🤖 Generated with [Claude Code](https://claude.com/claude-code)
