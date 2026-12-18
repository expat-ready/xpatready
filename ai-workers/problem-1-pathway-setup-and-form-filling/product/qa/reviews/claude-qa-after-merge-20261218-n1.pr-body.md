Title: qa: after-merge 19 Dec rounds 9–10: #7677, #7730, #7703, #7763, #7764 PASS

Records and qa paths only. Cloud qa lane; round asked by Lead 21. Live AI off, US$0. Tested on main 904105d638, with the web rebuilt for it, on fresh isolated copies.

## What
* `qa/reports/after-merge-2026-12-19-0136.md`, round 9:
  * The PRs' own checks, run twice, exit 0 each.
    * #7677: ui2 menu look 43/43, pl11 axe journey 250/250, adopt05, adopt13, pf6a, pl22.
    * #7730: ui4a contract 13/13.
    * #7703: fo6v_bind 36/36, fo6_fake_page, fo6v_adapter, pf24w, fo6cs signing browser 86/86, fo6j.
  * A person's walk at 1440 and 390 px, twice, 54/54 each: the side menu's look, the header colour read and the signing checks.
* New `tests/qa/walk_after_merge_1219.ts`: the walk.

* `qa/reports/after-merge-2026-12-19-0316.md`, round 10, main 2a93780d0b:
  * The PRs' and the frame's checks, run twice, exit 0 each: ui_a2 tasks pill 7/7, ui7 billing 19/19, pf5s2 55/55, billing_no_customer 27/27, copy_c2 18/18, ui2, pf6a, pl11 250/250.
  * A person's walk at 1440 and 390 px, twice, 38/38 each: the Tasks pill, Plan and billing as the copy is and with a card on file, and one screen per menu group.
* New `tests/qa/walk_after_merge_1219_r10.ts`: the round 10 walk.

## Counts
0 new bugs, 0 closed.

## Not proven
#7703's "Done when (open after merge)": the desk's retainer signing on staging after the staging deploy.

Seen and not logged: the picker's Representative opens /cases in the simulated shell. That is QA-1340, another lane's.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiQ9yXNtiFRn4ouDLcJ
