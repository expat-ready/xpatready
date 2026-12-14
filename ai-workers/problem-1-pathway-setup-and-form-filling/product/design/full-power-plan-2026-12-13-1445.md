# Full-power plan, 13 Dec 14:45 IST to 14 Dec 03:00 IST: M1 to M4, each counted only when proven (P-1009)

Drafted for the tech lead (Lead 6), read-only, from origin/main 1624c66b80 and the GitHub API (open PRs read 14:3x IST). The founder's order (13 Dec ~14:4x IST): finish M2, M3 and M4 alongside M1's last Works in 10 to 12 h. **P-1009: a milestone item counts only when proven, never on merge.** All ETAs are estimates in IST from these numbers: product queue, product-alone batch ~115 min median per merge, product batch 2 ~86 min, records ~10 min; a size-S lane ~4 to 5 h to an approved PR, size M ~7 h; qa walk or score ~1 to 1.5 h after the merge.

**Counts now:** M1 Works 109/110 · M2 golden journeys 6/15 (GJ1, 4, 5, 6, 11, 15) · M3 UI proven 0/28 · M4 SEC proven 2/5 (SEC-1, SEC-4).

**Correction to the M3 merged list:** two more UI rows are already on main: **PL-9 part 1 (help "?" on demo screens and the /help centre, #6469)** and **PL-11 (accessibility pass and the /accessibility statement, #6524)**. DD-1a (security headers, #6514) is also on main. With the 28 read as the shaped list (`design/shaped-ui-security-2026-12-11.md`), PL-16c as one row and PL-22a replaced by PL-22-K4 and K5, 16 rows are merged and **12 are not**: PL-2, PL-4, PL-12, ADOPT-03, -04, -13, -19, -28, PL-22b, PL-22c, PL-11b, plus PL-9b/PL-11a only if the Lead's list counts them apart (both are built inside #6469 and #6524). The Lead should confirm the 28 list once in STATE.

## 1. Remaining items per milestone

### M1, 110 Works (1 left)
| Item | State | Lane | Depends | ETA |
|---|---|---|---|---|
| R1.5 c4 (staff deactivation proven on staging) | #6782 approved, queued (runtime, app code); #6788 pipeline (founder merge: `.github/**`) | queue, founder, desk, qa | #6782 → founder merges #6788 → staging deploy → staging-wall-user kind=leaver dry then real → staging-walk on main → qa records R1.5 Works (supersedes #6761) | 110/110 ~19:00 |

### M2, 15 golden journeys (9 left)
| GJ | What is missing | State | Lane, app code, migration | Depends | ETA proven |
|---|---|---|---|---|---|
| GJ2 Sell and bill a firm | QA-1085 fix merged (#6753); j_20 green twice in a row on main | qa only | qa; no code | none | ~17:00 |
| GJ9 Change and recovery | IJ-3 merged (#6564); `check_qa_6409` re-run on main | qa only | qa; no code | none | ~17:00 |
| GJ12 Document rejected and asked again | AG11-DOCCHASE **#6742** approved, queued | queue | runtime; app code | none | merge ~16:30, walk ~18:30 |
| GJ8 Privacy and rights | HUMAN-REVIEW-1 **#6767** approved, queued | queue | runtime + screens; app code; **migration** | migration order | merge ~17:00, walk ~19:00 |
| GJ14 Renewal or extension | SA1B-KEYDATES **#6741** queued (**migration**) and RQ-07-P2 **#6769** approved, not labelled | queue; desk Ready + gate line + label for #6769 | runtime; app code | #6741 first | ~20:30 |
| GJ3 Firm ready to work | AG18-CASE **#6661** approved, conflict (merge-main lane running); **migration**, Lead migration read | merge lane, Lead | runtime; app code | conflict fixed | merge ~20:00, walk ~21:30 |
| GJ13 Staff off-boarding | AG1-LEAVER **#6764** approved, blocked; AG1-LEAVER-LOCK **#6796** draft (lane running) | lane, queue | runtime; app code | #6796 done, then both merge | ~23:30 |
| GJ10 Client portal | CP1-PORTAL-Q **#6805** draft (lane running); CP1-PORTAL-SIGN shaped, no PR; CP1-PORTAL-PAY shaped, no PR (money: Lead read) | 2 new runtime lanes | runtime (+ screens for SIGN); app code; no migration named | all three edit `api/src/portal-todos.ts`: Q → SIGN → PAY | Q ~19:00, SIGN ~00:30, PAY ~03:00 to 04:00, walk after: **at risk** |
| GJ7 Employer and LMIA | 17-row chain (`design/shape-gj7-2026-12-13.md` §4): #6665 queued, #6749 (founder merge, `.mergify.yml`), #6780 AG17-OFFER (gate lines held by desk), #6740 CP9-2 queued, #6779 CP9-3 (waits CS-98s3a), CS-98c, -98d, -98e, -98s1, -98s2, -98s3a, AG17-LINK, CP9-2b, -4, -5, -6, AG17-12 chain: shaped, no PRs | many lanes | runtime + screens; app code; migrations (#6749, #6780) | chain ~14 lane-days, longest path ~8 serial | **not by 03:00** (earliest Tue 15 to Wed 16) |

### M3, 28 UI rows scored by qa at 8+/10, no Must failed (0 proven)
Scoring: the running qa scoring lane takes the 16 merged rows; at ~40 min per row (3 widths, axe, journey score) one lane ends ~01:30, so a second lane splits them.
| Row (business name) | State | Lane, app code | Depends | ETA proven |
|---|---|---|---|---|
| 16 merged rows (PL-20, -16b, -1, -5, -13, -10, -17, -8, -14, ADOPT-05, PL-6, -16c, -22-K4, -22-K5, PL-9, PL-11) | on main | qa scoring; no code | none; each "Not met" becomes a bug, a Must failed needs a fix row | ~23:00 with 2 lanes |
| ADOPT-28 One shared step frame | shaped row, no PR | screens; app code; S | none | merge ~21:30, score ~23:00 |
| ADOPT-03 Error page per route | shaped row, no PR | screens; app code; S | none | merge ~21:30, score ~23:00 |
| ADOPT-04 Code split per route | shaped row, no PR | screens; app code; S | ADOPT-03 merged (same route seam) | ~03:30: **at risk** |
| ADOPT-19 Shared "no access" state | shaped row, no PR | screens; app code; M | none | merge ~00:00, score ~01:30 |
| ADOPT-13 One settings hub | concept on main (`screens/adopt-13-settings-hub/`), Q1-Q4 wait for the Lead; P-223 (4) Lead approval | screens; app code; S | Lead answers Q1-Q4 | merge ~23:30, score ~01:00 |
| PL-12 Import open matters | shaped, narrowed by Lead 6 (duplicate of AG18-CASE); lane stopped | screens + runtime; app code; M | #6661 merged | ~03:00 to 04:00: **at risk** |
| PL-2 Demo resets to the finished story | proof row (qa); no fix expected | qa; no code | QA1082-WON-PROSPECT #6799 (edits `check_pl2_golden.ts`) | ~20:00 |
| PL-4 Mail authentication on a real inbox | shaped; deploy; founder merges `deploy/` | deploy; founder CloudShell | STAGING-DOMAIN #6117 (blocked: no AWS on a lane) | **not by 03:00** |
| PL-22b Shared components on the tokens | **NOT SHAPED** as a row (split proposal only; PL-22a audit K1-K3, K6, K7 also not shaped) | screens | founder's early look (P-223, P-993 (3)) | **not by 03:00** |
| PL-22c Page sweep and token guard | **NOT SHAPED** | screens | PL-22b | **not by 03:00** |
| PL-11b Accessibility fixes after the sweep | **NOT SHAPED** | screens | PL-22c | **not by 03:00** |

### M4, security and scale proof (3 left)
| Item | State | Lane | Depends | ETA proven |
|---|---|---|---|---|
| SEC-2 ZAP scan of staging (+ SEC-2a CSP, SEC-2b anti-clickjacking) | try 2 run 49089724668 **queued** since 14:25 IST (runner queue); SEC-2a #6800 draft; triage lane running | evidence; no code | the run starts; report triaged on main | ~18:00 |
| SEC-3 Load test at 10x on staging (k6) | `load-sec3.yml` on main; #6677 (founder merge) + founder's settings change; report draft #6529; SEC-3-SEED closed | founder or desk dispatch (dry, then real), evidence lane for the report | not in the same minutes as SEC-2 | run ~19:00, report ~21:00 |
| SEC-5 One-page security brief | shaped row, no PR (skeleton only) | evidence; records | SEC-2, SEC-3 numbers | ~23:00 |

## 2. Count and capacity
* **App-code merges the plan needs by 03:00:** M1 1 (#6782) · M2 10 (#6742, #6767, #6741, #6769, #6661, #6764, #6796, #6805, SIGN, PAY) · M3 6 (ADOPT-28, -03, -19, -13, -04, PL-12) · a reserve of ~4 fix rows from scoring · ~6 already in flight elsewhere (#6799, #6798, #6762, #6801, #6765, #6758) = **~27**. GJ7 adds ~17 more and is out of the window.
* **Queue capacity in 12 h:** product-alone ~2 merges/h (≈ 24); with batch 2 holding, up to ~4/h (≈ 48); the measured best is 5 to 8 merges/h including records. **Realistic: 24 to 36.** The plan fits only if batches of 2 hold, bounces stay rare and records PRs do not reset the queue.
* **Founder-only steps (batch them in one window):** #6788, #6749, #6677 + settings change, SEC-3 dispatch if the desk cannot, PL-4 CloudShell, PL-22 early look, #6527, #6671.
* **Cannot be done by 03:00, and why:** GJ7 (14 lane-days of shaped chain, 2 founder merges); GJ10 (three serial rows on one file, PAY needs a money Lead read); PL-4 (staging has no domain, #6117 blocked; founder CloudShell); PL-22b, PL-22c, PL-11b (NOT SHAPED; founder's early look, P-223); ADOPT-04 and PL-12 (each waits on another merge first). **Best case at 03:00:** M1 110/110 · M2 13/15 · M3 ~21/28 (if every score is 8+) · M4 5/5.

## 3. The next 8 lanes, start now, in order
Running now, not to touch: CP1-PORTAL-Q (`api/src/portal-todos.ts`, `contracts/portal-todos.ts`, `portal-questionnaire.ts`, `web/src/runtime/questionnaire.tsx`, portal `routes.tsx`, `home-page.tsx`, `questions-page.tsx`); AG1-LEAVER-LOCK (`work-handover.ts` files, `platform/identity/*`); QA1082 (`demo-front-office.ts`, `check_pl2_golden.ts`); QA1091 #6798; SEC-2a/2b; M3 scoring; AG18-CASE merge lane. **App-code lanes are at the cap of 5:** lanes 3, 4, 5, 7 and 8 need the Lead to raise it (founder's full-power order) or to wait for a free place.

| # | Row | Goal | Start line | Files it touches |
|---|---|---|---|---|
| 1 | GJ re-walk (R1.GJ) | Prove GJ2 and GJ9 now, then GJ12, GJ8, GJ14, GJ3, GJ13 as each merges | `/qa milestone` golden journeys | `qa/golden-journeys-2026-12-13c.md`, `qa/BUGS.md` |
| 2 | M3 scoring, lane 2 | Score half of the 16 merged UI rows (PL-9, PL-11, PL-16c, PL-17, PL-22-K4, K5, ADOPT-05, PL-8) | `/qa milestone` UI scoring | qa reports only |
| 3 | ADOPT-28 | One step frame for import and merge dialogs | `/next screens ADOPT-28` | new `components/ui/step-frame.tsx`, `import/import-flow.tsx`, `duplicates/merge-dialog.tsx` |
| 4 | ADOPT-03 | Error page and not-found inside each frame | `/next screens ADOPT-03` | `web/src/modules.tsx`, `App.tsx`, new `components/ui/route-boundary.tsx` |
| 5 | CP1-PORTAL-SIGN | Client's agreement to-do opens signing and returns done | `/next runtime CP1-PORTAL-SIGN` | `api/src/front-office/signing/`, `public-sign/sign-page.tsx`; `portal-todos.ts` only after #6805 merges |
| 6 | SEC-5 | Skeleton of the one-page brief, numbers filled as SEC-2/3 land | `/next evidence SEC-5` | new `design/data-room-2026-12/security-and-scale-brief.md` |
| 7 | ADOPT-19 | One "no access" state and feature-off banner | `/next screens ADOPT-19` | 2 new `components/ui/` files, 12 client-money and booking pages; never `client-money/settings/card-payments/section.tsx` (#6762, #6801) |
| 8 | ADOPT-13 | One settings hub at /platform/settings | `/next screens ADOPT-13` after the Lead answers Q1-Q4 | `account-sections.ts`, `modules/platform/routes.tsx`, new `modules/platform/settings/` hub page |

**Next in line, when a place frees:** CP1-PORTAL-PAY (after SIGN's `portal-todos.ts` edit) · ADOPT-04 (after ADOPT-03) · PL-12 (after #6661) · CS-98c (after #6749) · PL-2 proof (qa, after #6799).

## 4. Risks
1. **Weekly plan:** the pipeline audit measured it running out ~02:00 IST 14 Dec at today's pace, with extra usage off; adding 8 lanes brings that earlier. The founder must be asked now (P-1009 work stops when the plan stops).
2. **Queue:** ~27 app-code merges against 24 to 36 places; one red batch costs ~2 h. Merge order: M1, then M2 rows, then M3.
3. **Migrations:** #6741, #6767, #6661 (and #6749, #6780 for GJ7) each carry one; the one-migration-at-a-time rule can serialise them.
4. **Runners:** the ZAP run has waited since 14:25 IST; SEC-2 and SEC-3 must not run in the same minutes.
5. **Scoring can fail rows:** each Must failed adds a fix row and a second merge; M3's count may fall short of what is merged.
6. **Founder steps** gate M1 (#6788), SEC-3 and PL-4; PL-22b/c and PL-11b need his early look before shaping.

## 5. Lead 7 rulings (13 Dec ~15:0x IST)
1. **M3 correction checked on main:** #6469 (PL-9 part 1), #6524 (PL-11) and #6514 (DD-1a) are merged, so the scoring lanes take 16 rows. The 28-row list is **not** settled yet: the plan names 16 merged plus 11 not merged, which is 27. The Answers Lead reconciles it against `design/shaped-ui-security-2026-12-11.md` and records the 28 in STATE once.
2. **App-code lane cap raised from 5 to 8** until 03:00 IST 14 Dec, under the founder's full-power order. Start lanes 1, 2, 3, 4, 6 and 7 now. Lane 5 (CP1-PORTAL-SIGN) starts when #6805 merges. Lane 8 (ADOPT-13) starts after the Lead answers Q1-Q4.
3. **Merge order:** M1, then M2, then M3. Migrations go one at a time: #6741, then #6767, then #6661. **Withdrawn 15:2x IST (Answers Lead: migration stamps are #6661 050000 < #6741 050200 < #6767 140000):** the queue order stands; a PR whose stamp falls behind main's newest is restamped by its lane at once (rename only), then gets a diff-only Lead read and an Approve on the new head.
4. **Weekly plan:** the desk asks the founder now when he switches accounts, before the ~02:00 IST run-out.
5. **Best case stands:** M1 110/110, M2 13/15, M3 ~21/28 (if every score is 8+), M4 5/5, each counted only when proven (P-1009). GJ7, GJ10 PAY, PL-4, PL-22b/c and PL-11b are out of the window.
