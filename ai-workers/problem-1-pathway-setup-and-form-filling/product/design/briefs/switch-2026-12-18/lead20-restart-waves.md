# Restart waves for the new account (Lead 20, 18 Dec 2026, read from git at 16:17 IST)

The desk starts these, after its canary lane has pushed. Opus 5.5 medium, cloud, one fresh lane per row. A branch with a push in the last 30 minutes is not restarted. "Pushed" below is the head's commit time (git does not give the push time).

## Wave 1 (4 lanes)
| # | Row | Branch / PR | Head | Commit | Brief (this folder) |
|---|---|---|---|---|---|
| 1 | qa after-merge (batch of 15:24-15:33, then QA-1342 after #7630) | new `claude/qa-after-merge-20261218-n1` | from main f850a0fe14671d1dccf4ad155db1266ae1f8cde9 | - | lead20-brief-W1-qa-after-merge.md |
| 2 | UI-1a, conflict with main in `components/frame.tsx` | `claude/ui-shell-a-ui1a-tokens` / #7631 | c97cb9561d941a0354ca6051b933909596a458f2 | 11:11 | lead20-brief-W1-ui1a-conflict.md |
| 3 | UI-6 case header | `claude/ui6-case-header` / #7634 | c025faf21915d309cdeae26fb4afe4e7fa0946a8 | 12:43 | lead20-brief-W1-ui6-case-header.md |
| 4 | UI-8 open-a-case panel | `claude/ui8-open-case-panel` / #7679 | a88d0f9d676777e8528d9957c979c3bd21b8a381 | 07:30 | lead20-brief-W1-ui8-open-case.md |

## Wave 2 (4): ready, no predecessor
1. UI-10 tab row, new branch from main: its start condition (#7572 merged) is met. `lead17-speed-brief-UI-10.md`.
2. QA-1343 (Major, film path), #7627 `claude/film-majors-qa1343-clients-notfound` 76b978d00dbfdc7e3f6d8ca7757313eb442601db, 17 Dec 23:10: its red `check_bk3_client_browser`.
3. UI-2 menu look, #7677 `claude/ui-shell-a-ui2-menu-look` 2b6e3989cc167fef4f5656279534a7f54fe97ab3, 08:37: finish; its review waits for #7631.
4. CS-98s1a LMIA (Film 2), #7659 `claude/screens-cs98s1a-lmia-recruitment` bf129f0508380a6c96ba92bec2132c35c4ca97be, 10:20: only if a check is red. df19769c is on GitHub inside this branch, and the desk's table records an Approve in round 3.

## Wave 3 (4): after #7631 merges, or when quiet
1. UI-5 Home and Leads, `claude/ui-shell-b-ui5-hold` 221515416ecd4898efacbe89e7c459bb110fceab, 11:59: carries UI-1a's commits, so it has the same conflict until #7631 merges. `lead17-brief-ui-shell-b.md` (UI-5 only).
2. UI-1b crumbs, new branch, after #7631 and #7630 merge. `lead17-speed-brief-UI-1b.md` PR 2.
3. CORP-GOLDEN (Film 2), #7747 `claude/runtime-corp-golden` 2b1c7e6361f0701967e309e9dcb9c0cfacd641f5, 15:38: body and plan only; started today on the old account, so check it is quiet first.
4. NIGHTLY GJ14, #7680 `claude/nightly-red-1218-gj14-midnight` 36ad71e5a11c1df9b5b44d34e14037af256c181d, 07:28: its red `check_c75_review_page_browser` (linked to the quarantine gap, L4).

## Wave 4: still pushing on the old account at 16:17; take over each once it is quiet for 30 minutes, with a fresh head check
UI-9 (#7732, and `claude/ui-shell-c-ui9-wiring-draft` pushed 16:15) · UI-7 · UI-A2 · qa retest 1547 · QA-1420 (#7741) · QA-1421 (#7736) · cluster B (#7751) · BB-B (#7749) · cluster G (#7748) · cluster S · WIP-CAP-APPROVED · MAIN-REVERT-AUTO (#7752) · ESTIMATE-STD (#7742).

## Wave 5: after predecessors
UI-4b (after UI-1b and #7677) · UI-3 (after #7677) · UI-8b (after #7679) · clusters A, C, K, L (start conditions in their briefs) · FILM-2-FIRM (after CORP-GOLDEN).

## No lane needed
#7630 and #7731 have merge-queue batches (do not push to either) · approved by the desk's table, waiting on the wip-cap: #7700, #7678, #7703, #7682, #7715 · #7730 (UI-4a, Approve recorded on its branch) · #7723 (Approve staged on its branch).

## Not found
P-1117 (records and pipeline PRs first, founder-click label): no branch. It is PR 3 of `lead19-brief-pipe-finish-first-3.md`, one PR at a time, and PRs 1 and 2 are still being pushed; so probably not started. Flaky quarantine gap (L4): no branch and no brief.
