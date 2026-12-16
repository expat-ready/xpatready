# qa capability R1.105 — re-walk on main f4e7d475, 8 Dec 2026 (for Lead 62)

**Run.** `/qa capability R1.105` started again in this cloud qa copy, after this lane's proof PR #5934 merged (07:50 UTC, 8ec890fd92). Cloud qa, Opus 5.5 medium. Live AI off, US$0, no dispatch. Main: **f4e7d47579** (31 commits after aca33ad88f).

## Verdict
**Works (unchanged). j_105 22/22 three times, 1 HELD each** (the 90-day close, R1.22-later by P-916 and A601). All 3 clauses hold. Bugs: 0 new.

| What | Result |
|---|---|
| `walk.mjs j_105`, walk 1, fresh isolated copy | 22 PASS, 0 FAIL, 1 HELD, exit 0 (`2026-12-08-capability-R1.105-f4e7d47-run/j105_walk1.txt`) |
| `walk.mjs j_105`, walk 2, fresh isolated copy | 22 PASS, 0 FAIL, 1 HELD, exit 0 (`j105_walk2.txt`) |
| `HEADED=1 xvfb-run -a walk.mjs j_105`, walk 3 | 22 PASS, 0 FAIL, 1 HELD, exit 0 (`j105_walk3_headed.txt`) |
| `run-suites.sh --only` the R1.105 suites | check_aud5_keep_periods 57/57, check_pf11_firm_export 82/82, check_pf11c_close 48/48, check_pf21d_fo_eraser 85/85 (`suites.txt`) |
| `clauses.py check` | 0 problems |

## What changed since aca33ad88f
No keep-period, eraser, export or closure file. The changes nearest R1.105 are the platform frame and header (IR-3 #5772, IR-7 #5736) and passkey sign-in (PF-4bp). The hold page (W3, W4) and the 1440 px axe check (W6) sit inside that frame: they pass on all three walks.

## On GitHub's runners (P-339)
* #5934's merge 8ec890fd92: walks [48014144069](https://github.com/expat-ready/xpatready/actions/runs/48014144069) job 147299139816 **walk j_105 success**; item-proof [48014143929](https://github.com/expat-ready/xpatready/actions/runs/48014143929) job 147299103131 **prove (R1.105) success**.
* Main's head f4e7d47579: walks 48063490963 success (no j_105 job planned: no R1.105 file changed). The three local walks above are on f4e7d47579 itself.

## Could not test
* The shared demo :4400 (not reachable from a cloud copy).
* The 90-day close (HELD by A601).

## Questions for the Lead
None.

## Suggestions
None new.
