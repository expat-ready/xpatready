# PL22-K5-PLAIN review, round 1: no decision codes on the case home; tooltips on its icon-only buttons

**Reviewed:** PR #6833, `claude/determined-noether-s4s0pa` at 5b04b5a55d7dc7a0d010624f2508c904c015baff against origin/main 7fa915cc9 (`git diff origin/main...HEAD`, 7 files). I did not build this. I read root `REVIEW.md`, the judgement rules, both skills, the PR body (Done when), qa's QA-1120 and QA-1121 (#6817) and `screens/PL-22-K5/concept.md`. I ran my own isolated copy `rv_k5p` on port 4589 (AI_LIVE=off, configured checkpoint) and stopped it afterwards.

**Summary: 1 Important, 2 Nit, 2 Pre-existing.** Risky PR (REVIEW §5): no. It changes words, a tooltip wrapper and a test, with no schema, permissions, money or CI changes. Fix PR: for QA-1120 it fixes the **root cause**, because the codes are removed in the engine sentences themselves. For QA-1121 it fixes the **symptom qa named** (18 menus, the help "?", the 14×14 info button). One more icon-only control on the same page has the same bug (I-1).

**Verdict: Ship after fixes** (Reviewer: Changes). Fix I-1, then a round 2 on the diff only.

## Done when: proved?
| Line | Result | Evidence |
|---|---|---|
| 0 `P-nnn` in the visible text of main | Met | `check_pl22_k5_plain_browser.ts 4589 xr_studio_rv_k5p`: 15/15 passed (3 min 50 s). My own scan looked at every text node in main, hidden ones too (closed Details, the visually-hidden class sr-only) and title, aria-label and placeholder attributes. It found 0 `P-`/`FQ-` codes. The only code left is `(G3)`, in a title (PE-1). |
| A tooltip on hover and focus on every icon-only button | Met for `<button>`, **not for the page** | My probe covered every focusable icon-only control in main, 23 in all: 22 show a tip on focus. The **Role ⓘ** (`role=img`, tabIndex 0) shows only a bare title, so nothing appears on focus, and it is 12×12 (I-1). |
| Every icon-only button 24×24 or larger | Met for buttons | "What a release is" is 24×24 (probe). The Role ⓘ is 12×12 (I-1). |
| axe 0 at 1440/1024/375 | Met | Check lines 12–14 PASS. |
| Existing tests stay green | Met (the part I ran) | `check_pl9_help.ts 4589`: 164/164 (HelpTip on every demo screen: it opens, Escape closes it, focus returns). |
| qa re-scores 9+ with no Must failed | Open | This is qa's step. BIC-14 ("Tab to every icon and chip") would catch I-1. |
| The test fails without the change | Accepted by reading | I did not rerun it on the old code. The regex matches the old literal "(P-242, P-411)". Before this change the menus had no `role=tooltip`. This agrees with the builder's 9/15 mutation line. |

## Findings
**I-1 Important: one icon-only control still has only a bare title and no tooltip on focus.** Bug class: *bare title on an icon* (the same as QA-1121). The test proves less than it claims.
`web/src/runtime/filing-changes.tsx:84` (the "Role" column header in People and filings, case home). `<span tabIndex={0} role="img" title={ROLE_TIP} aria-label={ROLE_TIP}><Info className="size-3"/></span>` is a Tab stop. On hover it shows only the browser's title box; on focus it shows nothing; it is 12×12. My probe: `span[img] … title=yes 12x12 tipOnFocus=false`. Its neighbour in the same `<thead>`, "Principal applicant ⓘ", already goes through `Tip` (screenshot `kb-menu-tip.png`). This breaks EXPERIENCE §2.10 [M] and BIC-14 (Must), which this row's Done when puts to qa's re-score. The check misses it because `tests/check_pl22_k5_plain_browser.ts:68` selects only `main button`.
Fix: wrap it the way its neighbour is wrapped (`<TipProvider><Tip tip={ROLE_TIP}>…</Tip></TipProvider>`, without `title`) and give it a 24×24 hit area (the `size-6` pattern from `release-update.tsx:56`). Widen line 68 to every focusable icon-only control, for example `main :is(button,[role=button],[tabindex="0"]):visible`. Then the check fails if this line is put back.

**N-1 Nit: the tooltip repeats the button's name** (bug class: *duplicate accessible description*). `checklist.tsx:313`, `filing-changes.tsx:128`, `help-tip.tsx:17`: the tip text equals the `aria-label`. `Tip` sets it as `aria-describedby` (probe: describedby="Actions for Priya Raman"), so a screen reader reads the name twice. `components/status.tsx:13` says the content "never names" the trigger. Optional fix: a `Tip` option that leaves out the description when the tip is the name. Or record that this is accepted for icon-only buttons.

**N-2 Nit: the tooltip check is not tied to the button** (bug class: *loose assertion*). `check_pl22_k5_plain_browser.ts:72-73`: `tipShows` accepts the first `[role=tooltip]` anywhere on the page, and `away()` ignores a tooltip that stays. A stale tip from the button before would let the next button pass. Fix: check that the button's `aria-describedby` points to a tooltip whose text matches its `aria-label`.

**PE-1 Pre-existing: a decision-style code in a hover title, and a bare title on it.** `web/src/runtime/release-update.tsx:55`: the "Demo release" pill's `title` ends "(G3)". The check's regex (`P-nnn` only) cannot see it. Log it for a later row: plain words, through `Tip`.

**PE-2 Pre-existing: codes still sit in the case API.** `GET /runtime/cases/:id/prepare` carries 23 of them: `fees[].source_detail.checked` and `groups[].totals[].source.checked` ("… (P-230 (7)) … (P-171)", "(FQ-7 open)"), and `readiness[].status_rule` ("P-315: …"). `engine/runtime/case-checklist.ts:99,112` also writes "(P-170)" and "(P-171)" into user-facing strings. Today the case home shows none of them (I grepped the web: `checked` and `status_rule` are not shown). Any future reader would show them, so log a row to keep codes out of words that reach the screen.

## Things asked about
* **Tip around `DropdownMenu.Trigger`** does not break the menu. A mouse click opens it. Enter, Space and ArrowDown open it and put focus in it. A slow Enter (after 900 ms on the button) and a fast one behave the same. The tip closes when the menu opens (count 0 for both menus). Escape gives focus back to the button, whose tip shows again, as the PR says. `Tip`'s 600 ms rule did not keep a tip over an open menu, because focus moves into the menu and the blur closes the tip.
* **HelpTip on other pages:** `check_pl9_help.ts` passed 164/164, and the label is unchanged. Nesting a `TipProvider` inside pages that already have one is harmless.
* **The check's waits** are sound: it waits for the readiness and fee words, then for the skeleton to detach. It ran green on the first try. Its icon filter is too narrow (I-1).

## D1–D20 (only what this diff touches; the rest unchanged from `screens/PL-22-K5/review.md`)
D1 fit: met for QA-1120. QA-1121 is met except for I-1. · D10 language: no P-codes in view; `(G3)` remains in a title (PE-1). · D11 feedback: menus still show their busy spinner and the tip closes on open. · D12 visual: the 24×24 info button sits inline with no shift (`kb-menu-tip.png`). · D13 a11y: axe 0 at 3 widths, no sideways scroll at 1440/1024/720@200 %/375. The Role ⓘ fails (I-1). · D15 speed: the page is whole (fee words drawn) in 1.2–2.0 s. · D16 testability: the check exists, but its filter is narrow (I-1, N-2). · D17, D20: simulated only. · D2–D9, D14, D18, D19: no change from this diff.

## BIC (case-side; only the checks this diff touches)
| Check | Score | Evidence |
|---|---|---|
| BIC-14 tooltips on icon-only controls, hover and focus | **Partly** | 22 of 23 icon-only Tab stops have a tip; the Role ⓘ does not (I-1) |
| BIC-19 no internal ids on the main path | Met | Visible-text scan finds 0 codes. The hover title has `(G3)` (PE-1) |
| BIC-01–13, 15–18, 20 | N/A | Not touched by this diff; see `screens/PL-22-K5/review.md` |

## Could not check
Nothing with a real screen reader (the double read in N-1 comes from the DOM). No intended user walked it (D17, D20). I did not rerun the mutation on old code myself. Graph: `graph.mjs` ran (G1 0, G4 0, G5 0); this row adds no route or page.

## Questions (left out of this row, named so the Lead can log them)
QA-1122 (primary buttons under 44 px at 375 px), QA-1123 (type sizes off the team scale) and QA-1129 (phone chunking) are left out by the PR body. PE-1 and PE-2 above.

Reviewer: Changes 5b04b5a55d7dc7a0d010624f2508c904c015baff

---

# Round 2 (diff only, P-277): 5b04b5a55d..c102306d21

**Reviewed:** `git diff 5b04b5a55d7dc7a0d010624f2508c904c015baff..c102306d210c6a46c95313c8016dbbe6939cadb6` (8 files: 4 web, the check, 3 records), the builder's answers (PR comment 7671000070) and `break-report.md`. I ran my own copy `rv2_k5p` on port 4594 (AI_LIVE=off, PLATFORM_IDENTITY=local, configured checkpoint) and stopped it afterwards. `check_pl22_k5_plain_browser.ts 4594 xr_studio_rv2_k5p`: 17/17 passed (3 min 16 s, 24 icon-only controls). Probes: headless Playwright scripts in my scratchpad (not committed).

**Summary: 2 Important, 1 Nit, 0 Pre-existing.** Risky PR: no. Both Importants are new, sit in this diff and are one-line fixes. Under REVIEW §6 an Important still open after round 2 means Block, and the tech lead decides.

## Round-1 findings
| Finding | Status | Evidence |
|---|---|---|
| I-1 Role ⓘ (bare title, 12×12) | **Fixed** | `filing-changes.tsx:84`: it now uses `Tip` with no `title`, `size-6`. It is 24×24 at 400, 1024 and 1440 px. Focus shows its tip (`aria-describedby` → role=tooltip). The check now selects `button, a[href], [tabindex='0']` and finds 24 controls (23 + the Details ⓘ). |
| N-1 name read twice | Answered, accepted | The tip is meant to name the menu (QA-1121). The doubling is the same one the help "?" had before. |
| N-2 loose tooltip assertion | **Fixed** | `tipOf` (check:77) reads only the tooltip named by the control's own `aria-describedby`. A bare `title` gives "" and fails. Radix sets that attribute only while the tip is open, so a stale tip from another button cannot pass. |
| PE-1 "(G3)" | Fixed (words) | `release-update.tsx:55` no longer has the code. The bare `title` on the status pill stays out of this row, which is accepted (it is not an icon button). |
| PE-2 codes in `/prepare` | Left for the Lead | As asked. |
| Break M1 Details ⓘ 14×14 | **Fixed** | `employer.tsx:43` is `-my-1 size-6`: 24×24 at 375, 400, 1024 and 1440. The line keeps its 20 px height, the next line starts where it did, and it looks the same (`emp-375.png`). The check opens Details first. |
| Break m5 tip over an open menu | Behaviour **fixed**, but its check is not a real test (R2-I1) | With z-[70], Priya's menu plus Meera's hover tip overlap by 3,030 px², and 0 tip pixels are on top. With the menu forced back to z-50 in the browser, 339 sampled pixels (2 of the 9 check points) are tip. |
| Break m6 `data-state` | Answered, accepted | Nothing reads it, and `aria-expanded` is right. |
| Break m4 Stand-in codes | Left for the Lead (P-165) | As asked. |

## Layers (z-[70]), asked
On the case home the layers are `Dialog` z-50 (`controls.tsx`), the drawer at 55, tooltips at 60 and the Toaster at z-[100] (`frame.tsx:173`). The menus at 70 now sit above tooltips and dialogs and below toasts. The z-[60] layers (the session warning, the terms gate, the max-age dialog) belong to the system frame and are not mounted on `/cases/:id`. `confirm-dialog` opens only from a menu item, and choosing an item closes the menu. The menus are non-modal, so a focus or pointer move into any dialog closes them (Radix DismissableLayer). I found no case where a menu draws over a dialog.

## Findings (round 2)
**R2-I1 Important: the new "open menu is never covered" fail-guard cannot fail.** Bug class: *vacuous test* (a claim the tests do not prove). `tests/check_pl22_k5_plain_browser.ts:101-103` opens `[data-person-menu]` nth(0) (Priya) and hovers nth(1) (Arjun). At 1440 px Priya's menu (y 528–588) covers Arjun's button, so the forced hover lands on the menu. **No tooltip opens** (I counted 0 tooltip elements, with z-70 and with z-50 alike), and `covered` is empty either way. I ran a mutation in the browser that set the menu and its wrapper to z-50: pair 0→1 still gave `[]`, while pair 0→2 (Meera, the break report's pair) gave `["tip","tip"]`. Fix: hover nth(2) (the next button the menu does not hide), and first assert that a `[data-slot=tooltip-content]` is attached and overlaps the menu's box. Then the line fails if `z-[70]` goes back to `z-50`.

**R2-I2 Important: the Principal applicant ⓘ is 14×24 at 400 and 375 px (23.7×24 at 720 = 1440 at 200 %).** Bug class: *flex item shrinks below its size*. `filing-changes.tsx:84`: the `size-6` span sits in `inline-flex items-center gap-1` with the wrapping label "Principal applicant". It keeps `flex-shrink: 1`, so the narrow column squeezes it (measured `[14.19, 24, '1', 'auto']`). The PR answer says it "is also 24×24 now", and the row's bar is ≥ 24×24 at the widths the break report used. The check misses it because its icon pass runs only at 1440 (check:72-88), and axe allows it under the spacing exception. Fix: add `shrink-0` to both header ⓘ spans (and to the Details ⓘ button for safety). Then measure the icon pass at 375 px as well, or at least these two spans.

**R2-N1 Nit: `z-[70]` is a magic number outside the team's z-index scale.** `checklist.tsx:317`, `filing-changes.tsx:130`. `styles/index.css:9-11` names `--z-drawer: 55` and `--z-tooltip: 60`. Add `--z-menu: 70` and `z-menu` there so the next menu uses the scale. Optional.

## D1–D20, BIC (only what changed)
D12 visual: the header row grows from about 33 to 41 px (48 px at 375 px, where the label wraps). It looks balanced (`thead-375.png`), and Details is unchanged. · D13 a11y: axe 0 at 1440, 1024 and 375 px; no sideways scroll at 375, 400, 1024 or 1440; R2-I2 at 375 and 400. · D16 testability: N-2 fixed, R2-I1 open. · BIC-14: **Met** (24 of 24 icon-only Tab stops show their own tip on hover and focus, and Escape closes them). The size half is Partly (R2-I2).

## Could not check
No real screen reader was used, and no intended user walked it (D17, D20). The mutations were done in the browser (inline z-index), not in the source.

**Verdict: Block** (round 2 limit; tech lead decides). Fix list: R2-I1 (hover nth(2) and assert the tip exists), R2-I2 (`shrink-0` on the header ⓘ spans, and measure at 375 px).

Reviewer: Block c102306d210c6a46c95313c8016dbbe6939cadb6

---

# Fresh reviewer (REVIEW §6): whole head 801f532023 against origin/main 7fa915cc9

**Reviewed:** `git diff origin/main...HEAD` (18 files; the 5 stub-pass run files, `canary-digest.json` and `check_ai_orchestration.json` are suite outputs rewritten after the engine hash changed, so they were skipped under §2). I read it before I read rounds 1 and 2. I had no earlier round on this PR. Copy `fr_k5p` on port 4595 (AI_LIVE=off, PLATFORM_IDENTITY=local, configured checkpoint), stopped afterwards. Journey score: **9/10** (`journey-test-fresh-reviewer-2026-12-13.md`).

**Summary: 0 Important, 0 Nit, 0 Pre-existing** (new). Risky PR (§5): no, because it changes words, tooltip wrappers, sizes, two menu layers and one check. Fix PR: QA-1120 is fixed at the **root cause** (the codes are cut from the engine sentences `readiness.ts:195`, `filings.ts:234,371` and from the pill title `release-update.tsx:55`). QA-1121 is fixed for **every** icon-only Tab stop on the page (24), not only the 19 that qa named.

## Done when: proved?
| Line | Result | Evidence |
|---|---|---|
| 0 `P-nnn` in the visible text of the case home | Met | `check_pl22_k5_plain_browser.ts 4595 xr_studio_fr_k5p`: **20/20** (3 min 28 s). My own scan used a wider pattern (P, FQ, G, SI, QA, LR, PF, OS, BIC, AG …) over every visible text node in `body` plus every `title` and `aria-label`, at 1440 and at 1024 px with 200 % zoom: 0. |
| Tooltip on hover and on focus, every icon-only button | Met | Check lines 8–9 cover 24 controls (18 menus, 3 help "?", What a release is, the Role and Principal applicant ⓘ, the Details ⓘ). `tipOf` reads only the tooltip named by the control's own `aria-describedby`. A real Tab walk (30 Tabs) reaches "Actions for Priya Raman" with its tip visible. |
| At least 24×24 | Met | Check lines at 1440, 1024 and 375 px. My probe at 400 and 720 px (the widths in R2-I2) found 0 of 24 under 24. |
| axe 0 at 1440, 1024 and 375 px | Met | Check lines 15, 16 and 18. No sideways scroll at 400, 720, 1440 or 512 px (1024 at 200 %). |
| Existing tests stay green | Met (the part I ran) | `check_pl9_help.ts 4595`: **164/164** (`HelpTip` on every demo screen). A search of `tests/`, `acceptance/` and `p2/` found no reader of "(P-242, P-411)", "(P-171)", "(FQ-7)" or "(G3)", only code comments. |
| qa re-scores 9+ | Open | This step is qa's (P-1012). |
| The check fails without the change | Met | The code regex matches the removed literals, and the setup line proves that ≥10 missing-facts lines are drawn. A bare button has no `aria-describedby` tooltip, so `tipOf` gives "" for it. Menu over tip: in the browser I set the open menu back to z-50 and all 9 overlap points hit the tip (as built: 0 of 9 over a 3,030 px² overlap), so line 14 can fail. |

## Earlier findings: still open?
| Finding | Status now |
|---|---|
| R1 I-1 Role ⓘ (bare title, 12×12) | Fixed: `filing-changes.tsx:84`, `Tip` + `size-6 shrink-0`, no `title`. |
| R1 N-1 tip repeats the name | Accepted in round 2. The Role and Principal applicant ⓘ have the same double read (`aria-label` = tip text). This is the same class and the same entry, not a new finding. |
| R1 N-2 loose tooltip assertion | Fixed (`tipOf`, check:77). |
| R1 PE-1 "(G3)" | Fixed (words). |
| R1 PE-2 codes in `/prepare` and `case-checklist.ts` | Pre-existing, left for the Lead. It is not shown on the case home (my scan: 0). |
| R2-I1 menu-over-tip line could not fail | **Fixed** (see the mutation above). |
| R2-I2 Principal applicant ⓘ 14×24 at narrow widths | **Fixed**: `shrink-0` on both header spans and on the Details ⓘ (`employer.tsx:43`). 24×24 at 375, 400, 720, 1024 and 1440 px. |
| R2-N1 `z-[70]` outside the z-index scale | Still open, a Nit (does not block). |
| Break B-4 Stand-in tips name AG-nn and SI-n | Left for the Lead. The chip is demo chrome by design (P-165, the one "Stand-in" chip; it is hidden in recording mode, `stand-in.tsx:8`), so it is not this row's finding. |
| Break B-6 `data-state` reports the tooltip | Accepted in round 2. Nothing reads it (I checked again). |

**Layers:** the menus at z-70 sit above tooltips (`--z-tooltip: 60`) and dialogs (z-50), and below the Toaster. The z-60 system dialogs are not mounted on `/cases/:id`, and the menus are non-modal, so focus moving into a dialog closes them. No overlap fault was found.

## D1–D20 and BIC (only what this diff touches)
D1 fit: met (QA-1120, QA-1121). · D10 language: no codes in view or in titles. · D12 visual: the ⓘ hit areas use `-my-1`, so the line heights stay; the thead is a little taller (screenshot of the 1440 menu focus). · D13 a11y: met (above). · D16 testability: met; every Done-when line has a check that can fail. · D17, D20: simulated only. · Graph: `graph.mjs` G1 0, G4 0, G5 0; the row adds no route.
BIC-14 **Met** (24/24 hover and focus, Escape closes). BIC-19 **Met** for internal ids (0 codes). The rest are N/A (not touched).

## Could not check
No real screen reader. No intended user walked it. CI's `pr-suites`, `gates` and `ci` were *skipped* on this head when I looked, so the green results here come from my runs, not CI's.

## Questions (left out, for the Lead)
QA-1122, QA-1123 and QA-1129 (the PR body leaves them out), PE-2 and B-4 (above), R2-N1.

**Verdict: Approve** (Ship). No open Important.

Fresh reviewer: Approve 801f53202399386de24287f694da0affa4f2fddf
