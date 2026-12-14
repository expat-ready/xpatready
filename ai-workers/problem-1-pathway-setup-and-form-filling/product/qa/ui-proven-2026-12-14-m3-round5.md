# UI proven, 14 Dec 2026 — qa milestone M3-UI, round 5 (R1.80): ADOPT-04, PL-22-K4 re-score, PL-6, PL-12, PL-4 (P-1009, P-1012)

**Run:** qa milestone M3-UI, cloud session, on origin/main as each item lands. Isolated copies only (never :4400), live AI off, `AI_LIVE=off`, US$0. **Scope (the Lead's brief):** score each item the minute it is on main and nothing before it: ADOPT-04 when #6866 merges; PL-22-K4's re-score (tooltip rule BIC-14) when #6837 merges; PL-6 when its PR lands; PL-12 after #6661 and its own PR; PL-4 after its PR and the staging mail test. The 22 already counted (`qa/ui-proven-2026-12-13*.md` and #7006's `qa/ui-proven-2026-12-14-m3.md`) are not re-scored.
**Rule (P-1009, P-1012):** a screen counts at **8+/10 with no Must failed**. Scores follow skill journey-test (10 criteria, each 0, ½ or 1). Method and format as #7006's `qa/ui-proven-2026-12-14-m3.md`.

| Row | Screen | Score /10 | Musts failed | Counts | Try | On main |
|---|---|---|---|---|---|---|
| PL-22-K4 | Program structure `/structure` (re-score after QA1126-WHERE-USED, #6837) | **9.5** (was 9) | none (BIC-14 now **Met**; QA-1126 closed) | **yes** (already counted 13 Dec; stays counted) | 1 | 2807c63cd4 |
| ADOPT-04 | Code split per route | not scored | n/a | no | 0 | **not on main**: #6866 open |
| PL-6 | Silent fallback capture of the demo script | not scored | n/a | no | 0 | **not on main**: #7076 open (records only; the film is still blocked on ffmpeg-1013 in the cloud) |
| PL-12 | Bring your clients (Pricing line, "Import your clients") | not scored | n/a | no | 0 | **not on main**: #6661 merged ~13:00 UTC, but PL-12's own #7101 is open |
| PL-4 | Mail authentication production-grade | not scored | n/a | no | 0 | **not on main**: #7087 open; the staging mail test has not run |

**Count: UI proven stays 22/28** (once #7006 merges). PL-22-K4 was one of the 22 (lane 2, 13 Dec, 9); its re-score keeps it counted and closes its one BIC-14 Partly. Bugs: **0 new**; **QA-1126 closed** on retest (`qa/BUGS-CLOSED.md`).

## Poll
origin/main was polled every 10 minutes from 09:50 UTC: 71280c0cf4 → 3a5dd93f4b (#7069, a pipeline batch size) → 246f1fa9ad → 73bbde9bcf (#6661) → f383b08e10 → 2807c63cd4 (#6837, found at the 14:42 UTC check). Polling goes on for #6866, #7076, #7087 and #7101.

---

## PL-22-K4 — Program structure · 9.5 · counts: yes (try 1 of the re-score)
**Run:** main **2807c63cd4** (#6837 merged 14:34 UTC as 67303577c6). Isolated copy qa_k4 (:4475), started fresh twice. A fresh copy has no structure (my first walk found 0 rows), so on the second copy the builder's check loaded the P-112 Sample structure through the product's own "Add to Program structure" pop-up and `POST /structure/path` (it is not the capability under test). As Configuration author (user-A), then the Approver (user-B).

**Method.** (a) The builder's check `tests/check_w1_structure_browser.cjs`: **154 passed, 0 failed** on both fresh copies, its five QA-1126 steps included (`reports/2026-12-14-milestone-m3-r5/builder-check.txt`). (b) My own walk `studio/tests/qa/m3-ui-1214/walks-k4.cjs`, run twice on the same copy, both exit 0, logs identical apart from timings (`walk-k4-run1.txt`, `walk-k4-run2.txt`). It covers every greyed control by mouse and by keyboard, the link, a double click, a reload, the Approver, and the page at 1440, 1024, 720 (= 1440 at 200 % zoom) and 375 px with axe-core WCAG 2.2 A/AA. (c) Screenshots of each width and of the open Where used panel are git-ignored (`.gitignore:79`); rerun the walk to see them. **Limits:** no headed browser in this cloud container (headless, step by step, and I looked at the 1440 and 375 shots); the shared demo :4400 does not run here, so it was not walked read-only; D17/D20 simulated only.

**Journey** (Configuration author, 1440 × 900): Program structure settles in 0.35–0.50 s with 18 rows (2 pathways, 5 programs, 8 categories, 3 sub-categories, 9 combinations). Three rows have a greyed Delete: Temporary residence, Visitor programs, Visitor visa. With nothing hovered or focused, **no tooltip shows, and each of the three shows "See where used" right under Edit and the greyed Delete** (108 × 24 px at every width). Hovering each greyed Delete shows its reason as **text only, with 0 links or buttons**: "Can't delete: "Visitor visa" under it has a setup draft." (the two parents) and "Can't delete: its setup draft uses it." (Visitor visa). Keyboard only: the tree's one Tab stop, ↓ to Temporary residence, Tab to the greyed Delete (the same reason shows, 0 controls), Tab again lands on "See where used for Temporary residence" with a visible blue focus ring. Enter opens the details panel's Where used in 63 ms: "Stops it (4)", each Program under it with "deleted with it if nothing is used; retire it first to retire this one", and the panel's own greyed Delete repeats the reason in words below it. Escape leaves the panel open with focus on the link (the panel is not a dialog). A double click on the link opens one panel, no error. A reload keeps `/structure?node=temporary_residence` with the panel open and the link visible.
The Approver sees the same 18 rows and **no** "See where used" link. Their Delete actions show, and I did not hover them. Approving is the Approver's job, not structure, so K4's persona is the author.
**Each width:** axe **0 violations of any impact** at 1440, 1024 and 375 (and 720), and 0 with the Where used panel open at 1440. No sideways scroll at any width. At 375 the tree stacks and each greyed row's link sits under its actions. Type sizes 12/14/16/24 (on the team scale). One h1, "Program structure". No console error, no 4xx/5xx.

**Scores:** task 1 · next step **1** (was ½: the way to Where used beside a greyed Delete is now visible, by mouse and by Tab) · plain words 1 · feedback 1 · data 1 (the panel lists what stops the delete) · recovery 1 (reload, double click) · a11y and sizes 1 (axe 0; the link is 24 px tall, the WCAG 2.5.8 minimum; it is a text link, not a filled button, so P-795's 44 px does not apply) · speed 1 · visual ½ (UXL-01 Partly, unchanged from 13 Dec: the selected "Retail 9" segment is the same filled blue as the page's primary "+ Add") · trust 1.
**§6:** BIC-14 **Met** (was Partly: the tooltip says why and holds nothing to act on, and the action is a visible link; the chevrons were already Met under P-1012 (2)) · BIC-11 Met (one primary, "Add") · BIC-18, BIC-19, BIC-20 Met. **§7:** UXL-01 Partly (Should, as on 13 Dec) · UXL-11 Partly (Should, as on 13 Dec: at 375 the "Used by" column is not on the stacked rows) · UXL-09 Met.
**Seen, not findings of this row:** the Sample structure the builder's check loads has a "Visiter visa" row (its typo-name step). The panel's "Stops it" list names the Programs under the pathway, not the one draft that the tooltip names. The tooltip and the panel answer different questions, so this is not a conflict.

---

## What this round did not do
No suite rerun on 2807c63cd4 (`run-suites.sh`), no c8 coverage, no graph regeneration (UI rows, not Release 1 capabilities). `qa/CAPABILITIES.md` and `qa/clauses.tsv` not moved.

## Questions for the tech lead
1. **PL-4's "staging mail test":** #7087 says staging runs `-c xr:domain=none` (P-977), so no SES identity is built there. Which test counts as "the staging mail test" for PL-4, and who runs it (this cloud lane cannot deploy or send mail)?
2. **PL-6:** #7076 is records only, and the film is still blocked on ffmpeg-1013 (as in #7006's question 2). If #7076 merges without the film, is there a screen to score, or is PL-6 marked "not scorable here" for the count?
