Title: records: post-110 plan v2 — demo Sun 13 Dec cut, no AI workers in the launch build, Set-up co-pilot assessment (founder 10 Dec ~05:5x IST)

Records only: one design/ file (`product/design/post-110-plan.md`, follow-up to #6222) and this body. No app code, no pipeline or gate file; nothing moved, renamed or deleted. US$0. The current Lead labels it after reading the diff (P-385). Follow-up to #6222 (merged 05:48 IST, 89716c67cc); its base 3ab26d26da is on main, so this diff is the update alone. Founder decisions: DECISIONS P-989 (#6224).

## What and why
Founder decisions, typed 10 Dec ~05:5x IST via Founder desk 22, folded into the post-110 plan:
* **Demo in 3–4 days:** video Sun 13 Dec (fallback Mon 14), rehearsal Sat 12 Dec. Waves re-planned: W1 demo sprint (Fri 11 – Sun 13), W2 decide and tidy (Mon 14 – Wed 16), W3 essential build to the 15 Jan freeze, W4 harden to 28 Feb.
* **Demo cut (§1.1):** 19 demo-critical rows (named by CR id) before the demo; the other 19 demo-set rows after it.
* **No AI workers in the demo or launch build.** The built assists (C3.1/C3.2, C6.5, C7.5) stay, are shown in replay at US$0 and are re-walked nightly (U3, U8). Requirements AI workers will cover get the category "AI worker" (Lead, W2). The AI layer is told as a concept and starts after the demo.
* **Set-up co-pilot assessment (§1.2):** reuses the Works runs C11.2, C2.6, C3.1/C3.2, C3.4, C4.11, C4.7 and C11.8; new panel plus orchestrator, est. 3–5 lane-days. Recommendation: concept in the demo, built first after it (est. Works Wed 23 Dec).
* Clean-up stage A moves to Tue 15 Dec and U2 to W2, so nothing touches the gate or empties the queue during the demo sprint. Decisions re-cut to D1–D5 (demo cut + E1, co-pilot, clean-up dates, check flow, dates conflict).

## Checks
The three `python3 -I` count commands in §7 re-run from main eaa1265177 and register head 6447a254db: each exits 0 with the numbers in the doc. The 19 + 19 demo rows add up to the register's 38 open demo-set rows. No personal names.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
