# qa capability R1.60, then R1.115 — 4 Dec 2026

**Run.** Cloud qa, Opus 5.5 medium (P-788), for Lead 18 (`product/CURRENT-LEAD.md`). Main **bb33cb192** (#4947 on top of #4837's merge a93ec9728). Live AI off, no priced button clicked, US$0 (P-175). Every walk ran on its own fresh isolated copy (`isolated.sh`, never :4400), started and stopped in the same command. Per-step lines: `2026-12-04-capability-R1.60-R1.115/`. A new account, so this is a fresh read of both rows: nothing was carried over from earlier sessions.

## Verdict

| Row | Before | Now | Why |
|---|---|---|---|
| R1.60 Deposit request prepared on signature | Partial (3 Dec, j_60 22/23; FO-7s3r missing) | **Works** | All parts merged (a1 #3681, a2 #4480, b #4559, FO-7s3n #4742, FO-7s3r part 1 #4804, part 2 #4837). j_60 **23/23 on GitHub's runners** on #4837's merge a93ec9728: walks run [47345886532](https://github.com/expat-ready/xpatready/actions/runs/47345886532) job 145085527623, and item-proof run [47345886544](https://github.com/expat-ready/xpatready/actions/runs/47345886544) `prove (R1.60)` job 145085489118 (23/23). Here on main bb33cb192: j_60 23/23 twice. Both clauses confirmed. Two new Minor UX findings (QA-845, QA-846), neither on the clause path. |
| R1.115 Platform settings registry | Partial (3 Dec) | **Partial (unchanged)**: parts missing PF-115 part 2 (our console's Security settings form) | No PR is open or merged for part 2 (searched 4 Dec). `/system/security` is the "Coming soon" placeholder (`web/src/modules/system/security-page.tsx`, console routes from #4837). No verdict (P-606). |

**Main's head against the recorded walk.** walks.yml skipped j_60 on bb33cb192 (run 47346288211: the plan picked no journey), because #4947 changes no money or front-office code: its 13 files are the file scanner (`platform/files/scan`), the notifications contract, the deploy stack and its tests (`git diff --stat a93ec9728 bb33cb192`). So the GitHub run on a93ec9728 is the recorded walk for this tree. The two local runs on bb33cb192 match it step for step.

## R1.60: what a person does, and what holds underneath

**Persona.** The firm's Owner (Sample, agent/payment:record), then a Case Officer (agent/invoice:show only), then no session.

| Step | Result |
|---|---|
| W1-W2 Sign on paper → one PREPARED request CAD 1,000.00 + 130.00 estimated tax, no DR- number, no invoice; a second signature 409, still one | PASS ×2 (j_60), and check_r160_deposit_prepare 52/52 ×2 |
| W3, W3b Needs you item; the bell reads "Deposit request for <client>" and opens the request | PASS ×2 |
| **W4 Money › Client › Trust requests**: "Deposit request (not sent) · Prepared, waiting for you · CAD 1,000.00 · CAD 130.00 · CAD 1,130.00 incl. estimated tax", with Send, Edit amount…, Don't send… | **PASS ×2** (was the one FAIL on 3 Dec) |
| W5-W9 Send refused while trust details are empty; 403 without the key; firm B 404; Edit amount; Send numbers it; edit after Send 409; Don't send needs a reason | PASS ×2; by screens in check_fo7s3r_trust_request_list_browser 20/20 ×2 (refusal names Getting paid; keyboard; axe at 1024 and 1440; the answer kept with focus on it) |
| W10-W11 No deposit row → nothing; trust Unanswered then Yes → one request | PASS ×2; check_r160_deposit_catch_up 56/56 ×2 |
| W12 Gate A: the next capability's first step, R1.58: the deposit recorded against the sent request; it reads Paid | PASS ×2 |

**Explored by qa** (`studio/tests/qa/qa_r160_explore.ts`, 11/13 twice; the 2 FAILs are QA-845 and QA-846):
* Edit amount, wrong input on the screen: empty, `-5`, `0.00`, `10.005`, `1234567890` and `1 000` are each refused on the Deposit field. `abc` and `-1` are refused on the tax field. All in words; nothing stored. PASS.
* Keep it after typing 1,500.00 stores nothing. A reload with the dialog open and 2,000.00 typed stores nothing. Back and forward with Don't send half typed cancel nothing. PASS.
* API PATCH tested with a negative, zero, string, fractional or 10^15 amount, a negative tax, an empty body and an unknown field. Each gets a 400/422 Problem Details with a title and detail, never a 500. A Case Officer gets 403 on Edit amount and on Send; with no session, 401. PASS.
* Don't send: a reason of spaces only is refused on the field ("This is required."). A French, Chinese and Hindi reason is stored exactly as typed. PASS.
* A double click on Send gives one DR- number, one `trust_money.request_sent` audit line and no refusal notice. PASS.
* Two tabs: tab 2 cancels; tab 1 (stale) clicks Send. The API answers 409 CANCELLED, "This request is cancelled: it is not sent. Nothing was changed…". The page shows no words at all: the row just turns Cancelled. **FAIL → QA-845** (Minor UX).
* 400 px: no page scroll sideways and the total shows. But only Send is in view; "Edit amount…" and "Don't send…" are cut off at the table's right edge, reachable only by scrolling the table. Nothing tells the person they are there (screenshot taken locally, not committed). 720 px (1440 at 200 % zoom) is fine. axe at 400: clean. **FAIL → QA-846** (Minor UX).
* No script error on any page.

**Clauses** (`qa/clauses.tsv`): c1 "A signed retainer with a deposit row and trust Yes prepares one trust deposit request (Ask me first, no invoice)" is now **confirmed**: W1, W1c and W3-W9 by screens. c2 "the same signature event again makes none" is **confirmed** again (W2; prepare case 2 for the replayed vendor event).

**Protected set.** R1 rows have no acceptance pack under `studio/acceptance/`, so `works-set.mjs` lists R1.60 as "Works, no pack", as it does R1.59. Its proof on later merges is j_60 through walks.yml and item-proof.

## R1.115: re-score

* Parts: PF-115 part 1 #4744 merged 3 Dec (registry, versioned, audited, five-minute sign-in rule, global only). Part 2, the console's Security settings form (`check_pf115_registry_browser`), has no PR (search of 4 Dec: only #4744 and its queue PR #4801). The console's `/system/security` is a "Coming soon" placeholder.
* `check_pf115_registry.ts` passed 26/26 twice on bb33cb192. It covers:
  * the Owner changes the approved domains with a reason, and gets version 2 with one ALLOWED audit line;
  * a sign-in 5:01 old gets 401 STEP_UP_REQUIRED;
  * Admin and Support get 403, each refusal audited;
  * a firm's token gets 403 FIRM_SESSION_REFUSED, on read and on change;
  * revert to a missing version gets 404; to the current one, 409; with no reason, 422.
* Clauses stay `not`. No person can change or revert a setting through a screen yet (P-606). No journey (j_115) on main.

## Underneath

* Suites: the row packs above, each twice on bb33cb192. "Push on main dynamic" ran green on a93ec9728 (47345883279) and on bb33cb192 (47346286954). `run-suites.sh` was not run in full (a capability round).
* Coverage (c8) and `graph.mjs` were not run in this round (capability mode, one lane). They are left for the next milestone round; this is not a claim that coverage held.

## Bugs

0 Blocker · 0 Critical · 0 Major · **2 Minor** (new: QA-845, QA-846). **Closed: QA-835** (FO-7s3r merged; W4 passes; moved to `history/qa-bugs-closed-2026-12-04-r160.md`).

## Questions for the Lead

1. QA-846: should a table's row actions on a phone wrap under the row, as the "Sign out" header does, rather than sit in a sideways-scrolling table? The same `Table` is used across Money; one rule would fix them all.

## Suggestions

* After Send or Don't send, keep a refusal's words in the page's answer line (as `useActionAnswer` already does for a success), so a stale tab says what happened (QA-845). *Later* · *Capability*.
* Add `tests/journeys/j_115.ts` now, before PF-115 part 2, as j_60 was written before its parts (the console Security page: change, revert, a firm refused). *Needed for the proof* · *Capability*.

## Hand-over

R1.60 is Works and R1.115 is Partial (no verdict) on main bb33cb192. Next: walk R1.115 when PF-115 part 2 merges, and retest QA-845 and QA-846 with `studio/tests/qa/qa_r160_explore.ts`.
