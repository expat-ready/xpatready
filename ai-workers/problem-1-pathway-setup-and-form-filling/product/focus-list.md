# Focus list — the R1 items a builder brief may name (P-733 (1), P-734 (2); row ENF-733)

Kept by the tech lead. One line per Release 1 item with no, one or two parts left: the item, the row ids a brief may name for it, the owning Lead, the parts left. A session start whose brief is for an R1 item or a build row that is not on this page is refused by `tools/focus-check.py` (run by `tools/lane-preflight.sh --hook`), with the reason and this file's path. Tooling, qa, records and Lead briefs are not checked. To let a lane start on another item, add its line here first (the nearest items come first, P-733 (1)); remove a line when its item is Proven.

Format the check reads: a table line starting with the item id (`R1.<n>`, several separated by commas), then the row ids separated by commas (`-` for none). A part with its own backlog row (PF-19b3, FO-13i2) is listed by that id too, and so is a parent row its brief opens with (CS-DL1, FO-5, PF-21). The other cells are for people.

Seeded 19 Nov from the two nearest-to-done lists: Lead B's lane order of 19 Nov 12:3x IST (sections A, B, C; `design/lead-b-briefs/` on branch `lead-b-front-office`) and Build Lead C's list of 19 Nov 12:5x IST ("Nothing left", "One part left", "Two parts left"; `design/` on branch `claude/build-lead-c-647b40`).

## No build part left (merge, then proof)
| Item | Rows a brief may name | Lead | Parts left |
|---|---|---|---|
| R1.4 | PF-12b | Lead B | none: #2029 merges, then qa walks (firm walls) |
| R1.80 | - | Build Lead C | none: #2235 merges, proof is automatic, qa walks (IRCC forms) |

## One part left
| Item | Rows a brief may name | Lead | Parts left |
|---|---|---|---|
| R1.109 | J-109 | Lead B | J-109 |
| R1.37 | J-37 | Lead B | J-37 |
| R1.48 | PF-19b, PF-19b3, J-48 | Lead B | PF-19b part 3, then J-48 |
| R1.41 | FO-3st2, J-41 | Lead B | FO-3st2 with J-41 |
| R1.30, R1.31 | FO-4 | Lead B | FO-4 part 2a with its J-test |
| R1.33 | FO-9a, J-33 | Lead B | FO-9a's phone part with J-33 |
| R1.19, R1.89 | PF-5s, J-19 | Lead B | PF-5s part 1 with J-19 |
| R1.28 | J-28 | Lead B | J-28 |
| R1.40 | J-38 | Lead B | J-38 (FO-3w parts 1 and 2 are on main) |
| R1.77 | J-77 | Build Lead C | J-77, after #2169 |
| R1.74 | CS-DL1, CS-DL1b, J-74 | Build Lead C | CS-DL1b with J-74, after #2000 |
| R1.67 | CS-D1t, J-67 | Build Lead C | CS-D1t with J-67 |
| R1.79 | - | Lead 11 | statement send always whole (A534 / P-886; added 1 Dec by founder A537) |
| R1.75 | PF-29c | Lead 11 | PF-29c part 2b (#4470 draft; row 2 of Lead 9's 24-hour plan; added 1 Dec for the takeover lane) |

## Two parts left
| Item | Rows a brief may name | Lead | Parts left |
|---|---|---|---|
| R1.100 | PF-19e, PF-5v, J-100 | Lead B | PF-19e, then PF-5v part 2 with J-100 |
| R1.110 | FO-13i, FO-13i2, FO-13s, FO-13s1, J-110, QA-510 | Lead B | FO-13i part 2 (QA-510), then FO-13s part 1 with J-110 |
| R1.23 | PF-13 | Lead B | PF-13 part 1, then part 2 |
| R1.38 | FO-3st1, J-38, DEMO-LINK | Lead B | FO-3st1, then J-38 extended by its staff-zone step; DEMO-LINK (#2687, founder A245 and A258; reaches the booking page from :4400) fixes its Home target-size failure |
| R1.92 | PF-18a, PF-18s, PF-18np | Lead B | PF-18a part 2, then PF-18s (PF-18np first if it is not on main) |
| R1.53 | FO-5, FO-5b, FO-5s, J-53 | Lead B | FO-5b, then FO-5s with J-53 |
| R1.49 | QA-495, J-49 | Lead B | QA-495's remainder (case-side link emails: Build Lead C), then J-49 |
| R1.86 | PF-21, PF-21c, PF-21rs | Lead B | PF-21c, then PF-21rs |
| R1.8 | AUD-1m, J-8, PF-0a | Build Lead C | AUD-1m part 2a, then 2b with J-8 and PF-0a, after #2214 |
| R1.72 | FO-8, CS-K1, J-72 | Build Lead C | FO-8, then CS-K1 part 2 with J-72 |
| R1.10 | CS-V1, PF-28 | Build Lead C (PF-28: Lead B) | CS-V1 PR 3 and PF-28 |

## Track B (case side and client money; Lead B (Track B), P-785; founder A286/A287 22 Nov: one lane per open part)
| Item | Rows a brief may name | Lead | Parts left |
|---|---|---|---|
| R1.56, R1.60 | FO-7b, FO-7g, FO-7q, FO-7s1 | Lead B (Track B) | FO-7b part 1b (#2953), FO-7g parts 1w and 3, FO-7q, FO-7s1 |
| R1.57 | FO-7c | Lead B (Track B) | FO-7c parts 1-3 |
| R1.58 | FO-7ts, FO-7t | Lead B (Track B) | FO-7ts part 3 (#2368), FO-7t parts 1-3 |
| R1.65 | PF-F1 | Lead B (Track B) | PF-F1, PF-F1b, PF-F1c |
| R1.3 | CS-W2, CS-W3 | Lead B (Track B) | CS-W2 parts, CS-W3 parts 2-3, CS-W4 |
| R1.29 | FO-9b, FO-9s | Lead B (Track B) | FO-9b parts 1-2, FO-9s parts 2-3 |
| R1.93 | PF-17 | Lead B (Track B) | PF-17 parts 1-4 |
| R1.54, R1.61 | FO-6, FO-6ds, FO-5s, J-61 | Lead B (Track B) | FO-6 parts 3+, FO-6d, FO-6ds addendum r154 (Lead 39 on #3220), FO-5s, J-61 |
| R1.55 | FO-5d | Lead B (Track B) | FO-5d part 1 |
| R1.105 | PF-5 | Lead B (Track B) | PF-5 part 4; AUD-2 and PF-11c blocked (AUD-5 done, #2197) |
| R1.85 | PF-21b, PF-21d | Lead B (Track B) | PF-21b parts 2-3, PF-21d, PF-21rs |
| R1.76 | CS-NT1 | Lead B (Track B) | CS-NT1 parts 1-3 (#2320), CS-NT1t |

## Added by Lead 14, 1 Dec 21:5x IST (founder "start lanes", A550; Lead 13's recovery plan)
| Item | Rows a brief may name | Lead | Parts left |
|---|---|---|---|
| R1.61 | FO-6j, J-61 | Lead 14 | FO-6j (one link, sign then pay; j_61 W4-W8), then FO-7c part 2b and FO-7s2 part 2 |
| R1.60 | R1.60-a2, FO-NY-TR | Lead 14 | a1 (#3681 draft), a2, b; Needs you label for trust requests |
| R1.34 | PF-26, PF-26s, CS-X1 | Lead 14 | PF-26 parts 1, 1b, 2, PF-26s, CS-X1 parts 1-3 |
| R1.111 | FO-7s5 | Lead 14 | FO-7s5 (Send statement and Exports screens) |
| R1.106 | AS-1g, AS-1s, AS-1c, FO-15a, FO-15b, FO-15s, CS-106c | Lead 14 | AS-1g (#3478 draft), AS-1s, AS-1c, FO-15a, FO-15b, FO-15s, CS-106c |
| R1.107 | AS-2 | Lead 15 | AS-2 parts (five provincial streams, client copy) |
| R1.1 | R1.1, PF-4bv, PF-8cs, PF-8cf, PF-8e, PF-PRD1, PF-8pu, OPS-OUTBOX, PF-4bs3b | Lead 15 (rows added by Lead 36, 6 Dec; PF-PRD1 by Lead 91, 10 Dec, A614) | PF-PRD1 (production's first create; a deploy lane builds it, the founder merges deploy/), the smoke staff secret `xr/staging/SMOKE_STAFF_TOTP` + `xr-deploy-access` redeploy (founder), the first production deploy (P-938 order) |
| R1.113 | S1 | Lead 15 | S1 shaping writes its BACKLOG row first (A557) |
| R1.114 | S1 | Lead 15 | S1 shaping writes its BACKLOG row first (A557) |
| R1.115 | S1 | Lead 15 | S1 shaping writes its BACKLOG row first (A557) |
| R1.116 | S1 | Lead 15 | S1 shaping writes its BACKLOG row first (A557) |
| R1.117 | S1 | Lead 15 | S1 shaping writes its BACKLOG row first (A557) |
| R1.118 | S1 | Lead 15 | S1 shaping writes its BACKLOG row first (A557) |
| R1.119 | S1 | Lead 15 | S1 shaping writes its BACKLOG row first (A557) |
| R1.120 | S1, PF-120 | Lead 15 | S1 shaping writes its BACKLOG row first (A557) |
| R1.121 | S1 | Lead 15 | S1 shaping writes its BACKLOG row first (A557) |
| R1.5 | R1.5, PF-4br, PF-4bp, QA-1060, QA-1059, PF-8pu, OPS-OUTBOX, PF-4bs3b | Lead 43; Lead 91 (QA-1060, QA-1059: 10 Dec 04:5x IST, A614) | QA-1060 (passkey decoy shape until a real start runs, runtime fix: the brief gate refused it while it was off this list), then the founder's device step QA-1059 and qa's re-walk (PF-4br, PF-4bp on main) |
| R1.15 | R1.15 | Lead 15 | next open part on AWS's own address (A556, A557) |
| R1.66 | R1.66 | Lead 15 | next open part on AWS's own address (A556, A557) |
| R1.105 | R1.105 | Lead 15 | next open part on AWS's own address (A556, A557) |
| R1.97 | AUD-1c, AUD-2s | Lead 43 | AUD-2s (staging archive wiring); live staging proof after the founder's AWS deploy |

## Added by Lead 36, 6 Dec 08:4x IST (the seven rows that had no lane, Lead 35's B1-B7)
| Item | Rows a brief may name | Lead | Parts left |
|---|---|---|---|
| R1.91 | R1.91-4 | Lead 36 | R1.91-4: j_91 plan change, yearly, hosted portal (Mac lane, Stripe test key; P-916) |
| R1.22 | PF-11x, PF-5s-p3 | Lead 36 | PF-11x, PF-5s part 3 |
| R1.62 | PF-4pa, PF-4pm, PF-4pw | Lead 36 | PF-4pa, PF-4pm, PF-4pw |
| R1.98 | FO-4c, FO-98c, CS-98r, CS-98a | Lead 43 | FO-98c (QA-905, a case for the won company); CS-98r and CS-98a after 7 Dec (P-916, cited ESDC values) |

## Added by Lead 40, 6 Dec 20:3x IST (rows in flight on the new account; the desk's lane starts)
| Item | Rows a brief may name | Lead | Parts left |
|---|---|---|---|
| R1.107 | AS-2cs | Lead 40 | AS-2cs Share with client (#5282: own suite red, fix on the branch) |
| R1.62 | PF-4ps, PF-4ps-b2, PF-4ps-b3, PF-4ps-c | Lead 40 | PF-4ps (b2) #5434 founder hand-merge, (b3), (c) |
| R1.52 | PF-19mi | Lead 40 | PF-19mi inbound sync (#5432) |
| R1.120 | PF-120-3a, PF-120-3b | Lead 40 | PF-120 parts 3a (#5446) and 3b |
| R1.91 | R1.91-5 | Lead 40 | R1.91-5 (#5376): W9 email audit line, W10 portal host |
| R1.3 | CS-W2-evidence, CS-W4 | Lead 40 | CS-W2 part 7 evidence (Lead 40 ruling on #5429), CS-W4 part 2 |

## Added by Lead 42, 6 Dec 22:52 IST (cloud push fixed; the desk's 22:5x cloud starts)
| Item | Rows a brief may name | Lead | Parts left |
|---|---|---|---|
| R1.43 | FO-3s6 | Lead 42 | FO-3s6 build (concept approved by Lead 41 22:3x; cloud lane session_0193mKov2PsZXQTkacEH5Zei) |
| R1.52 | PF-19ms | Lead 42 | PF-19ms screens (concept pushed; waits on the Lead's concept approval and its four questions) |
| R1.36 | FO-12s, FO-12s-f1 | Lead 42 | FO-12s-f1 (clause 2, one PR; Lead 42 on #5481) |
| R1.106 | QA-899, QA-900, QA-901, QA-902 | Lead 42 | screens fix: factor and grid labels in words, each score line with its source (page, quote, date), missing answers in words, no "0" total under all-blank lines (qa #5479) |
| R1.57 | QA-885 | Lead 42 | j_57 W4: Stripe Checkout fields inside iframes; frame-aware selectors (Lead 42 on #5483) |
| R1.107 | - | Lead 42 | qa re-walk after #5282 merged (item-proof PASS) |
| R1.3 | QA-896, CS-W4 | Lead 42 | QA-896 and CS-W4 part 2 (desk 2 cloud lane) |
| R1.52 | PF-19mi, PF-19ms, PF-19mc, PF-19mx, FO-11 | Lead 44 | PF-19mi part 2, then PF-19ms (concept approved 7 Dec, #5482), then PF-19mc, PF-19mx, FO-11 |

## Added by Lead 93, 10 Dec 06:0x IST (founder: maximum parallel lanes, P-991)
| Item | Rows a brief may name | Lead | Parts left |
|---|---|---|---|
| R1.80 | B174 | Lead 93 | B174: the XFA engine merge-work timing test (nightly red risk on IRCC form filling) |

## Demo cut: added by Lead 94, 10 Dec 06:3x IST (compressed plan v2 §5, PR #6238; demo Sun 13 Dec, P-989, P-990 D1)
| Item | Rows a brief may name | Lead | Parts left |
|---|---|---|---|
| R1.80 | PL-16b, PL-1, PL-2, PL-6, IR-2, IR-2b, IR-2c, IR-2d, IR-4, IR-7, IR-12, IR-14, DEMO-DATE, DEMO-SCRIPT, DEMO-REHEARSAL, DEMO-RECORD, N-LIFT | Lead 94 | the 16 open demo-critical rows of the compressed plan §5 (R1.1/R1.5 via PF-4bs3b are listed above), plus N-LIFT (§5 "also startable today"); a demo row still open at Sat 12 Dec 20:00 IST is cut from the script or the demo moves to Mon 14 Dec |

## Compressed plan wave 1: added by Lead 94, 10 Dec 06:4x IST (P-992: founder approved compressed plan v2, #6238, LMIA stays Must)
R1.80 is the anchor cell the check reads (P-733 format); these rows are not R1.80 parts. They are Must rows of the compressed plan (Charter V2 scope, P-954) and records work the founder approved.
| Item | Rows a brief may name | Lead | Parts left |
|---|---|---|---|
| R1.80 | AI-STRATEGY | Lead 94 | AI-STRATEGY: records/evidence report due Sat 12 Dec 12:00 (A615-A619, #6234) |
| R1.80 | CS-98r, CS-98a, CS-98b, CS-98c, CS-98d, CS-98e, CS-98s1, CS-98s2, AG17-C, AG17-1, AG17-2a, AG17-2b, AG17-3, AG17-4, AG17-5, AG17-6, AG17-7, AG17-8, AG17-9, AG17-10, AG17-11, AG17-12, AG17-EVm, CP9-2, CP9-2b, CP9-3, CP9-4, CP9-5, CP9-6 | Lead 94 | the LMIA chain (plan §4: CS-98r first, serial, lands Wed 16 Dec) and CP-9 (P-954, P-992 (2)) |
| R1.80 | IR-15, J-23 | Lead 95 | walk j_23 (Branding) answers IR-15's "Discard changes" confirm dialog: red on main since 8ebaa03d80, a test-only fix; traced on https://github.com/expat-ready/xpatready/pull/5864 (added 10 Dec 09:2x IST, Desk 22's start was refused by P-734) |

## Compressed plan Should: S3 (added by shaping session S3, 10 Dec; the Lead approves each batch PR; rows in BACKLOG "Compressed plan v2, Should rows shaped by S3")
The item cell names the R1 items the rows extend (P-733 format); these rows are not parts left of those items, which stay as qa recorded them. They are Should rows of the compressed plan (P-991, P-992).
| Item | Rows a brief may name | Lead | Parts left |
|---|---|---|---|
| R1.98, R1.20, R1.53, R1.54, R1.5, R1.92 | AG17-PLAN, AG17-LINK, AG17-QNR, AG17-PACK, AG17-RETAINER, AG17-OFFER, AG1-RECOVER, AG1-LICENCE | Lead 95 | S3 batch 1 (10 Dec): the six AG-17 extras first (they extend the LMIA chain), then AG1-RECOVER (after the Lead's DD-7a answer) and AG1-LICENCE (after IJ-2) |

## Compressed plan Should: S3 batch 2 (shaping session S3, 10 Dec; batch 1's line is in #6268; rows in BACKLOG "Batch 2")
| Item | Rows a brief may name | Lead | Parts left |
|---|---|---|---|
| R1.75, R1.106, R1.37, R1.56, R1.77, R1.98, R1.80, R1.35 | AG1-LEAVER, AG3-PROSPECTQ, AG4-PUBLIC, AG6-ADDCOST, AG7-DECFIX, AG7-EMPQ, AG7-FORMONLY, AG7-IMPORTCASE | Lead 95 | S3 batch 2 (10 Dec); AG4-PUBLIC, AG7-DECFIX, AG7-IMPORTCASE and AG3-PROSPECTQ wait on nothing |

## Compressed plan Should: S3 batch 3 (shaping session S3, 10 Dec; batch 1 is #6268, batch 2 its own PR; rows in BACKLOG "Batch 3")
| Item | Rows a brief may name | Lead | Parts left |
|---|---|---|---|
| R1.72, R1.101, R1.63, R1.48, R1.76, R1.49, R1.74 | AG7-CLIENTADD, AG7-QUESTBACK, AG7-QUESTBACK-SIGN, AG9-REQUEST, AG9-REUSE, AG10-EVENTS, AG10-OPTOUT, AG11-MINDER | Lead 95 | S3 batch 3 (10 Dec); all wait on nothing except AG7-QUESTBACK-SIGN (after AG7-QUESTBACK) |

## Compressed plan Should: S3 batch 4 (shaping session S3, 10 Dec; batch 1 is #6268, batch 2 #6276, batch 3 #6287; rows in BACKLOG "Batch 4")
| Item | Rows a brief may name | Lead | Parts left |
|---|---|---|---|
| R1.121, R1.74, R1.63, R1.36, R1.45, R1.75, R1.120, R1.46, R1.56, R1.58 | AG11-ESC, AG11-DOCCHASE, AG11-TPLMSG, AG11-DEACT, AG12-STARTER, AG12-AUTOPAGE, AG12-MONEYMSG, AG12-GUARD | Lead 95 | S3 batch 4 (10 Dec); AG11-TPLMSG, AG11-DEACT and AG12-STARTER wait on nothing; AG11-ESC after AG11-MINDER, AG11-DOCCHASE after AG9-REQUEST, AG12-AUTOPAGE after AG12-STARTER and AG11-DOCCHASE, AG12-MONEYMSG after AG12-STARTER and AG11-TPLMSG, AG12-GUARD after AG11-TPLMSG |

## Compressed plan Should: S3 batch 6 (shaping session S3, 10 Dec; rows in BACKLOG "Batch 6"; AG7-IMPORTCASE edited in place)
| Item | Rows a brief may name | Lead | Parts left |
|---|---|---|---|
| R1.35 | AG18-CASE, AG18-NOTES | Lead 95 | S3 batch 6 (10 Dec); AG18-CASE after AG7-IMPORTCASE and AG18-CLOSEDa; AG18-NOTES after AG18-CASE |

## Compressed plan Should: S3 batch 5 (shaping session S3, 10 Dec; batches 1-4 are #6268, #6276 and their own PRs; rows in BACKLOG "Batch 5")
| Item | Rows a brief may name | Lead | Parts left |
|---|---|---|---|
| R1.75, R1.74, R1.62, R1.63, R1.101, R1.54, R1.56, R1.20, R1.98 | AG13-DATEDTASK, AG15-VIS, AG15-WORK, AG15-BEHALF, AG15-EMAIL, AG15-FILINGS, AG16-NUMBERING, AG16-VIEW | Lead 95 | S3 batch 5 (10 Dec); AG15-EMAIL and AG16-NUMBERING wait on nothing; AG13-DATEDTASK after AG11-MINDER, AG15-VIS after CP9-2b, AG15-WORK after AG7-QUESTBACK, AG15-BEHALF after AG15-WORK, AG15-FILINGS after AG15-VIS, AG16-VIEW after PF-6vt and AG17-PLAN |

## Added by Lead 97, 10 Dec 13:1x IST (P-993, P-994 production look; R1.5 staging bugs; nightly 10 Dec fixes; S2 answers)
| Item | Rows a brief may name | Lead | Parts left |
|---|---|---|---|
| R1.5 | PF-4bp-stg, PF-4bp-su, PF-4bs-2s | Lead 97 | PF-4bp-stg (staff App client lacks USER_AUTH: WebAuthnNotEnabledException), then PF-4bp-su and PF-4bs-2s, then the founder's Touch ID step (QA-1059) |
| R1.80 | PL-20, PL-21, PL-22, IR-13, PL-14 | Lead 97 | PL-20 same-tab links first; PL-21 patterns; PL-22 after PL-21 (P-993, P-994) |
| R1.52, R1.97, R1.98, R1.100, R1.120 | NF-1, NF-2, NF-3 | Lead 97 | the nightly 48472556068 fixes |
| R1.1 | DD-3, DD-5, PF-4pcog, D6-54 | Lead 97 | shaped by S2 (#6319, #6331); after the 110 |
| R1.80 | PL-1, PL-2, PL-5, ADOPT-28, PL-13, PL-17 | Lead 98 | wave 1 UI of the P-997/P-999 push (11 Dec): UI by Thu 17; full order and file collisions in `design/shaped-ui-security-2026-12-11.md` §Wave order (PL-13 after PL-20 #6354 merges; PL-5 before PL-14 and PL-8) |
| R1.1 | SEC-1, SEC-2, SEC-3, SEC-4, SEC-5 | Lead 98 | the P-999 security and scale pack, due Tue 15 Dec (SEC-2 = DD-1, SEC-3/SEC-4 = DD-5, SEC-5 on DD-4); SEC-2 and SEC-3 never in the same minutes |
| R1.63 | AG9-REJECT, AG9-REQUEST, AG9-REUSE | Lead 98 | GJ5 and GJ12 (document rejected and asked again); AG9-REJECT first, same files |
| R1.85 | HUMAN-REVIEW-1 | Lead 98 | Should, optional, never a blocker (founder 11 Dec); after the Must rows |
| R1.3 | IJ-1, IJ-2, IJ-3, AG11-DEACT, AG1-LEAVER | Lead 98 | x-actor trust first (IJ-1 → IJ-2 → IJ-3; the top runtime lane, 11 Dec audit); gates GJ9 and GJ13 and the SEC-1 walls proof |
| GJ10-15 | CP1-UPLOAD-STATE, CP1-STILLNEEDED, CP1-PORTAL-TODO, CP1-PASSWORD, RQ-03, RQ-07, SA1B-KEYDATES, AG9-REQUEST, AG11-DOCCHASE | Lead 98 | GJ10–15 in scope 1 (founder 11 Dec); portal easy and important first: CP1-UPLOAD-STATE → CP1-STILLNEEDED → CP1-PORTAL-TODO → CP1-PASSWORD; one migration in flight from cutting it to merge |
| records | GJW-1, GJW-2 | Lead 98 | golden-journey walk kit and packs; GJ4 and GJ6 first, then GJ15 and GJ11 |
| GJ10-15 | AG7-IMPORTCASE, AG18-CASE, AG11-DOCCHASE | Lead 98 | GJ3 and GJ13 chain rows, after IJ-3 (runtime.ts) |
| R1.19, R1.21 | SA1-COUNTRY, SA4-TAXNUM | Lead 98 | GJ1 (QA-1067, launch Canada: country Draft to Active) and GJ2 (QA-1068, the firm's sales-tax numbers on invoices); one migration slot each, SA1-COUNTRY first; the tech lead reads each diff (migration; money for SA4) |

## Added by Lead 1 (new account), 16 Dec 10:56 IST (the desk's switch hand-over, wave 1; P-992 LMIA stays Must)
| Item | Rows a brief may name | Lead | Parts left |
|---|---|---|---|
| R1.80 | LMIA-VERIFY | Lead 1 | table: each P-992 Must employer row built or missing, with evidence; missing Musts become wave-2 lanes |

## Added by Lead 1, 16 Dec 11:10 IST (P-1020 Majors after the switch; P-1019 Film 2 names; P-1021)
| Item | Rows a brief may name | Lead | Parts left |
|---|---|---|---|
| R1.82 | QA-1240-FIX | Lead 1 | record the previous edition's accepted-until date at the impact review's accept (tick box, IRCC quote), API check + browser step; then QA-1241-FIX |
| R1.72 | QA-1241-FIX | Lead 1 | partial move: open filings to the new release, submitted ones keep theirs (pin chain), `nothing_open` refusal, panel and c95 checks |
| R1.80 | IR-2e | Lead 1 | part 2 (P-1019): employer names and the finished story's officer line lose "(Sample)", reset renames with audit, walk readers by data; excluded: "Team (Sample)" and "Letter of invitation (Sample)" |
| R1.62, R1.56 | QA1321-INVOICE-CASE | Lead 1 | QA1321-INVOICE-CASE (API: caseId on a draft + PUT case; screen: Case picker on the draft detail, reused by FO-7s1 part 2's builder); from qa QA-1321 Major |

## Added by Lead 2, 16 Dec 12:0x IST (Founder desk 1's GitHub sweep: drafts with real work, security gaps; founder ~11:4x IST "fix the lab now for speed and quality")
| Item | Rows a brief may name | Lead | Parts left |
|---|---|---|---|
| R1.66 | SCAN-MULTIPART | Lead 2 | continue #5685: multipart-route files scanned like every upload, never served before clean; breaker |
| R1.45 | SA5-CASE-FIELDS | Lead 2 | continue #6879: checks blocked; case messages fill dates, amounts, outstanding documents, case number |
| R1.80, R1.5 | SE-4 | Lead 2 | parts a (#6934) then b (#6939); part c (#6955, a workflow file) after, founder merges |
| R1.80 | SEC-CODEQL-TRIAGE | Lead 2 | verdict table of all open code-scanning alerts, then one fix PR per real app group |
| R1.80 | CORP-NAV | Lead 2 | Corporate menu section gated by the plan; employer page with linked worker cases (P-1040) |
| R1.80 | CORP-FILTERS | Lead 2 | All / Individuals / Corporate filters on Clients and Cases (P-1040) |
| R1.80 | CORP-GOLDEN | Lead 2 | one Sample employer with two linked worker cases in the golden story, after #7351 (P-1040) |
| R1.80 | FILM-STAGING-SIGNIN | Lead 2 | Film 1 opening: real staging sign-in filmed by the job (P-1039) |
| R1.80 | NIGHTLY-J22-BRANDING | Lead 2 | nightly J-22: Owner finds Branding in My account (R1.23) |
| R1.80 | NIGHTLY-J10-IDS | Lead 2 | nightly J-10: malformed id answers 404 on client corporate routes |
| R1.80 | STAGING-RESET-STREAMS | Lead 2 | staging reset loads the five provincial streams |
| R1.80 | STRAY-CASE-NOTFOUND | Lead 2 | QA-1343: unknown case address shows Page not found |
| R1.80 | STRAY-SIGNIN-GATE | Lead 2 | QA-1340, QA-1341: signed-out Cases and Content go to sign-in and back |
| R1.80 | STRAY-PICKER-SESSION | Lead 2 | QA-1342: a picker person is signed in to the firm |
| R1.80 | STRAY-REPLAY | Lead 2 | the 659-address sweep as a replayable check |
| R1.80 | FILM-RECORDER-RETAINER | Lead 2 | QA-1360 Blocker: recorder stops at scene 4 (retainer template) |
| R1.80 | FILM-SCENE7-HANDOFF | Lead 2 | QA-1361: scene 7 films the client questions; no silent PASS |
| R1.80 | GOLDEN-PRIYA-WON | Lead 2 | QA-1362: the filmed family is a won client everywhere |
| R1.80 | CONFLICT-PLAIN-WORDS | Lead 2 | QA-1363: conflict panel in plain words |
| R1.80 | CORP-LINK-UI | Lead 2 | link a worker case to an employer position (P-1040) |
| R1.80 | PL-22c | Lead 8 | PL-22c part 4 of 4 (https://github.com/expat-ready/xpatready/pull/7443): fresh review done, then merge; PRICING-APPLY waits on it (17 Dec) |
| R1.1 | PF-5cog, STAGING-FIRM-BY-HAND, STAGING-HUMAN-REPLAY | Lead 8 | P-1051 (17 Dec): staging firms made like a human; sign-up on Cognito first, then the hand walk, then its replay |
| R1.98 | CS-98s1a | Lead 11 | GJ7 (QA-1072): open an LMIA file and its Recruitment step, plus the demo clock fixture (CLOCK_FIXTURE; 404 when off; staging/production refuse it); row on claude/qa-gj7-r198, brief lead11-brief-cs-98s1a.md (17 Dec) |
| R1.69 | CS-D6-W3K | Lead 11 | end the CS-D6 W3 keyboard quarantine (known-failures csd6-w3-keyboard, past its fix-by date 14 Dec) |
| R1.64 | J64-DONE-ATTACHED | Lead 11 | QA-1396: j_64/j_66 wait on the done state, not the hidden words (after QA-847); Film 1 line 6 |
| R1.80 | STAGING-NO-PICKER | Lead 11 | QA-1395: staging /sign-in shows no pretend-person picker (P-1045) |
| R1.1 | STAGING-WALL-USER-ONE-LINE, STAGING-FILM1-MEMBER | Lead 11 | staging-wall-user: refuse a newline in firm_key/owner_email (Lead 11's read of #7614); then B3's agent sign-in into the existing Film 1 firm (film1-member kind; founder's morning decision) |
| R1.80 | UI-SHELL-POLISH, UI-SHELL-A, UI-SHELL-B, UI-SHELL-C, SETTINGS-NO-TAB | Lead 13 | Film 1 line 21 and 23: UI-1a #7631 and UI-6 #7634 to a fresh review, then UI-SHELL-B; SETTINGS-NO-TAB #7572 fix (P-1059, P-1063, P-1078, P-1083; 18 Dec) |
| R1.1 | SIGNUP-NO-EMAIL, SHOW-PASSWORD | Lead 13 | the founder's staging sign-up sent no email (Film 1 lines 15, 27); Show password on sign-up, sign-in, set-password (founder's bug, 18 Dec) |
