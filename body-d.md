**What and why.** Enforcement sprint part (d), item 5 (founder A529 / P-881, A530 / P-882 item 5; tech lead Lead 9). Records only: `product/design/retire-list-2026-12-01.md`. It lists which custom workflows, scripts, hooks and hand steps each new setting lets us retire, with the trigger for each and the pieces that stay (with reasons). **Nothing is deleted.**

**Plan.** Read each named workflow and script header on origin/main, map each to the setting from parts (b) and (c), and set a safe trigger: retire only after the replacement is Active for 24 h with clean rule insights, one row per PR.

**Checks and results** (each command and its exit code):
* The reviewer checked that every named file exists on origin/main, that each header matches its claim, and that a grep finds no caller of pr-ready.sh.

**Before and after:** nothing visible

**On the demo:** nothing

**Cost:** US$0. Live AI off.

**Risk:** low. A records page; each retirement is its own later PR.

**How to revert:** revert this PR

**Questions** (each with your recommendation):
* RULES cells for P-822 and P-823 say "owed, OS-3", but queue-gate.sh already has `suitesok()` and `afterlabel()`. Recommendation: correct the cells at the next RULES edit.

**Done when:** every row names its replacement and trigger, and nothing is retired before its replacement blocks. Reviewer verified.

Reviewer (Opus, fresh context): round 1 Changes on 16ac8087c (3 Important, 4 Nit, all fixed); round 2 `Reviewer: Approve 6f54aff540ec1d3408524b1d3e1e452f01101995`.

Item: none (pipeline; founder A529, A530 item 5).

Duplicate check: searched open PRs and origin/main ed969dc37 at 08:31 IST for a retire list; none.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01MXNda6uaZZALDEYaeFURfk
