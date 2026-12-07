# qa capability R1.54 — re-walk on main after #5747 (FO-6jb-f2), 7 Dec 2026

Asked by Lead 52 (brief Q-54, 7 Dec 18:2x IST). Cloud qa, Opus 5.5 medium. Main **0a742972a** (fetched 7 Dec ~13:3x UTC). Isolated copies only, live AI off, US$0, no vendor call, no priced button pressed.

## Verdict
**Partial, unchanged. No Works (P-339).** Clause 2 (any uploaded PDF can be sent for signature) is green again on main. **Clause 1 (signing in the vendor's sandbox) still waits:** its fix, FO-6jb-f2 = [#5747](https://github.com/expat-ready/xpatready/pull/5747) ("j_54 W2 on BoldSign — pick a signature style before Save & use"), **is on main** (merge f341ee87d, 7 Dec 11:03 UTC), but **no `walks-boldsign` run has walked j_54 on BoldSign since**. Works needs that one green run on main ≥ f341ee87d.

## The run Lead 51 named is the stand-in rail, not BoldSign
Run [47796989842](https://github.com/expat-ready/xpatready/actions/runs/47796989842) is workflow **walks** (not walks-boldsign) on main **ccb460418** (#5744's merge, 10:07 UTC), **before** #5747 merged (11:03 UTC). The walks workflow has no PLATFORM_BOLDSIGN_API_KEY, so j_54 runs on the stand-in page. It cannot prove clause 1.

## Evidence
| Where | Commit | Rail | Result |
|---|---|---|---|
| GitHub walks [47806273934](https://github.com/expat-ready/xpatready/actions/runs/47806273934) (on #5747's merge push), job `walk j_54`, artifact `walk-j_54-f341ee87…` (16052952812) | f341ee87d | stand-in page | **22 PASS · 0 FAIL · 0 HELD** |
| Local `node studio/tests/journeys/walk.mjs j_54`, run 1 (isolated copy j54 :4454) | 0a742972a | stand-in page | **22 PASS · 0 FAIL · 0 HELD** |
| Local, run 2 (fresh copy) | 0a742972a | stand-in page | **22 PASS · 0 FAIL · 0 HELD**, the same steps |
| GitHub walks-boldsign, last runs: [47772380258](https://github.com/expat-ready/xpatready/actions/runs/47772380258) (6f715a4c0), [47729636080](https://github.com/expat-ready/xpatready/actions/runs/47729636080) (8612127a8), [47723243677](https://github.com/expat-ready/xpatready/actions/runs/47723243677) (d980a5a2a) | all before f341ee87d | BoldSign sandbox | failure (W2, the cause #5747 fixes); **no run after #5747** |

Screenshots (stand-in rail, local run 1): `2026-12-07-capability-r154-rewalk/` — 006 the client signs on the stand-in page (CLIENT_SIGNED), 013 the prospect's card says Signed, 014 the card offers the signed copy, 015 an uploaded PDF sent to two people (one OTHER request), 021 the prospect's page offers Send for signature.

## What works on main (stand-in rail)
W1 one RETAINER request, client + firm signer. W2 the door (link, code, consent, session 200) and the client signs. W3 the firm signs last (SIGNED). W4-W5 sealed copy and audit file stored and downloaded, sha256 as stored. W6 listed on the person; the card says Signed and **now offers the signed copy (FO-5s step PASS, was HELD on 44dc58110)**. W7 an uploaded PDF to two people, each signs by their own link, filed on both, the prospect does not move. W8 a non-PDF 422 in words, no session 401. W9 the page offers Send for signature. No page error.

## Clauses (qa/clauses.tsv)
* Clause 1 — vendor sandbox: stays `confirmed` from the Mac hand walk (6 Dec, 7312709e); its GitHub proof (P-339) is the missing green walks-boldsign run.
* Clause 2 — any uploaded PDF: re-confirmed on 0a742972a by this report.

## Bugs
None new. 0 Blocker · 0 Critical · 0 Major · 0 Minor. QA-879 (j_54 cannot sign on BoldSign) stays open until the walks-boldsign run is green; #5747 is its fix.

## Not tested
* j_54 on BoldSign: needs `walks-boldsign` dispatched on main; this cloud copy has no BoldSign key and the dispatch is the Lead's (walks.yml header: a cloud lane asks the Lead).
* Headless 400/1024/1440 replay and axe: not re-run (no screen changed in the signing path since 44dc58110's walk; the changes since f341ee87d are the sample ribbon and words).

## Questions for the Lead
1. **Question for the tech lead:** I recommend you dispatch `gh workflow run walks-boldsign.yml --ref main` now (sandbox, no priced call, US$0). On green, qa scores R1.54 Works with that run id and closes QA-879; on red, qa reads the W2 recording again.

## Suggestions
* *Later · Scaffolding:* the walks-boldsign workflow could run on the merge push of any PR that changes `tests/journeys/j_54.ts`, so a BoldSign fix is proven on its own merge without a hand dispatch.
