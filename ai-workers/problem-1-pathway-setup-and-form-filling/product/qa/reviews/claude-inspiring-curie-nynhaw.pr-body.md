Title: qa: milestone M3-UI round 5 — PL-4 on its done-when (DKIM 2048 pin + mutation, List-Unsubscribe headers; Gmail proof pending #6117), UI proven 25/28

**Count: UI proven 25/28.** That is the 22 already counted, plus ADOPT-04, PL-12 and PL-4 (on its done-when). Round 5 of milestone M3-UI (R1.80). PL-4 was scored on origin/main 7cefde354b (#7087 merged 03:28 UTC as e2b8cf64dd). It was scored the tech lead's way: on the row's done-when, minus the domain-only Gmail evidence, which is pending on #6117. Live AI off, US$0.

| Item | Verdict | On main |
|---|---|---|
| **PL-4** mail authentication | **done-when met in scope (2 of 2 parts), counts**; Gmail SPF/DKIM/DMARC proof **pending on #6117** | e2b8cf64dd (#7087) |
| PL-12 Bring your clients | 9.5, counts (merged in #7173) | yes |
| ADOPT-04 | 9.5, counts (merged in #7151) | yes |
| PL-22-K4 re-score | 9.5, counts (merged in #7113) | yes |
| PL-6 | not scorable here, try 3 of 3: no film (ffmpeg-1013 missing) | yes (#7076) |

**PL-4 evidence:**
* PL-4 has no screen, so there is no journey walk and no axe. #7087 is the SES DKIM pin plus the synth check, not the pricing page.
* **Synth check, with mutation** (`pl4-checks.txt`):
  * On main, PF-8b passes for staging and production, and "PL-4 fail: unpinned or 1024-bit key is caught" is ok.
  * Dropping the pin (`easyDkim()`) turns both PF-8b passes `not ok` with "DKIM key not pinned to RSA_2048_BIT".
  * Restored afterwards; the tree is clean.
* **Message-many headers** (`pl4-mail-headers.txt`):
  * `check_pf19b2_ses.ts` gave 46 passed, 0 failed.
  * A marketing mail carries List-Unsubscribe and `List-Unsubscribe-Post: List-Unsubscribe=One-Click`. A code mail carries neither.
* **Gmail inbox proof:** not run. Staging runs with `xr:domain=none` (P-977) and #6117 is open.

**Seen, not a PL-4 finding:** deploy-synth is red on main (e2b8cf64dd and 7cefde354b). The failing test is `waf.test.ts:169`: "x-system-session is not redacted from the WAF log". IJ-4's header and the WAF row (#7026) crossed. #7190 is open to fix it, so I added no new QA row.

**Files:**
* `qa/ui-proven-2026-12-14-m3-round5.md`: the PL-4 row and section, the count, question 1 marked answered, and a new question 4.
* `qa/reports/2026-12-14-milestone-m3-r5/pl4-checks.txt` and `pl4-mail-headers.txt`.
* `qa/BUGS.md` is not touched (no rows closed).

**Question for the tech lead** (report, question 4): who runs PL-4's Gmail send once #6117 gives staging a domain, and does PL-4 then come back to qa for the headers?

Every item in round 5 is now scored or marked with its reason.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0142rSKGjzuATxw3hqLWrVnU
