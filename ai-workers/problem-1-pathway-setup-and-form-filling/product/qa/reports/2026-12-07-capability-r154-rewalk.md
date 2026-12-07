# qa capability R1.54 — re-walk on main after #5747 (FO-6jb-f2), 7 Dec 2026

Asked by Lead 52 (brief Q-54, 7 Dec 18:2x IST). Cloud qa, Opus 5.5 medium. Main **0a742972a** (fetched 7 Dec, before 12:55 UTC / 18:25 IST). Isolated copies only, live AI off, US$0, no vendor call, no priced button pressed.

## Update, 7 Dec ~18:4x IST: the BoldSign run (walks-boldsign [47825035106](https://github.com/expat-ready/xpatready/actions/runs/47825035106), main 38064eb3a)
Dispatched by Founder desk 3 on this report's question. Read from the job log (job 146649039293): the artifact `walk-j_54-boldsign-38064eb3a…` (16062198451, 150 MB) cannot be downloaded here, because the proxy refuses GitHub's artifact storage host (two tries).

**Verdict: Partial, unchanged; no Works (P-339).** j_54 on BoldSign: **11 PASS · 10 FAIL · 1 HELD** (rail line: "BoldSign sandbox (PLATFORM_BOLDSIGN_API_KEY present … api-ca.boldsign.com)"; the workflow's 28 self-checks PASS).
* **PASS, new:** W2. Client A signs on BoldSign's page through our door; the request reads CLIENT_SIGNED. #5747 (FO-6jb-f2, pick a style before Save & use) works.
* PASS: setup, W1 (provider BOLDSIGN), W7 send (one OTHER request, two signers), W8 (422 in words, 401), W9, no page error. In W7, signer B signs, but the signing step fails on C.
* **FAIL: W3.** The firm signer is the **second** signer on the document. "vendor page not finished (clicked: disclosure, continue, start signing, signature box, signature box, signature box, …)": the signature dialog (`#bs-signature-dialog`) never opens, so the walk clicks the `signature box` locator (`j_54.ts:290`) until its 3 min end. **W7 signer C** (also second on its document) fails with the same words, while B passes. W4, W5, W6 (no evidence row, downloads 409, the card says "Client signed") and the rest of W7 follow from it.
* HELD: W6 FO-5s, the card's signed-copy button on the BoldSign rail (R1.54-later).

**Attempt 2 and the cause (7 Dec ~19:1x IST).** Attempt 2 ([attempts/2](https://github.com/expat-ready/xpatready/actions/runs/47825035106/attempts/2), the founder's re-run, job 146668495712) failed the same way (11/21, W3 first), so it is not a flake. The recording (traces 2 and 4) shows the cause: a second signer's page shows the first signer's signed box ("Required Signature Applied") first, and the test clicks it instead of its own "Fill Required Signature Field". FO-6jb-f3 is pushed on claude/fo-6jb-f3-second-signer (test-only; walks-boldsign runs on main only, so it needs a merge, then a dispatch on main). The recording was read once this environment allowed the artifact host.

**Waiting clause: clause 1 (signing in the vendor's sandbox returns the signed file and its evidence, stored on the person).** Its next fix is **FO-6jb-f3** (proposed, runtime lane, tests only). Replay W3's trace in artifact 16062198451 and see what the second signer's page shows after a signature-box click. The pattern points at the locator, which matches a non-field element on a second signer's page, but that is a reading of the log, not of the page (P-502). Then dispatch walks-boldsign again. This is not the product: the Mac hand walk (6 Dec) signed both signers.

## Verdict (before the BoldSign run)
**Partial, unchanged. No Works (P-339).** Clause 2 (any uploaded PDF can be sent for signature) is green again on main. **Clause 1 (signing in the vendor's sandbox) still waits:** its fix, FO-6jb-f2 = [#5747](https://github.com/expat-ready/xpatready/pull/5747) ("j_54 W2 on BoldSign — pick a signature style before Save & use"), **is on main** (merge f341ee87d, 7 Dec 11:03 UTC), but **no `walks-boldsign` run has walked j_54 on BoldSign since**. Works needs that one green run on main ≥ f341ee87d.

## The run Lead 51 named is the stand-in rail, not BoldSign
Run [47796989842](https://github.com/expat-ready/xpatready/actions/runs/47796989842) is workflow **walks** (not walks-boldsign) on main **ccb460418** (#5744's merge, 10:07 UTC), **before** #5747 merged (11:03 UTC). The walks workflow has no PLATFORM_BOLDSIGN_API_KEY, so j_54 runs on the stand-in page. It cannot prove clause 1.

## Evidence
| Where | Commit | Rail | Result |
|---|---|---|---|
| GitHub walks [47806273934](https://github.com/expat-ready/xpatready/actions/runs/47806273934) (on #5747's merge push), job `walk j_54`, artifact `walk-j_54-f341ee87…` (16052952812) | f341ee87d | stand-in page | **22 PASS · 0 FAIL · 0 HELD** |
| Local `node studio/tests/journeys/walk.mjs j_54`, run 1 (isolated copy j54 :4454) | 0a742972a | stand-in page | **22 PASS · 0 FAIL · 0 HELD** |
| Local, run 2 (fresh copy) | 0a742972a | stand-in page | **22 PASS · 0 FAIL · 0 HELD**, the same steps |
| GitHub walks-boldsign, last runs: [47772380258](https://github.com/expat-ready/xpatready/actions/runs/47772380258) (6f715a4c0), [47729636080](https://github.com/expat-ready/xpatready/actions/runs/47729636080) (8612127a8), [47723243677](https://github.com/expat-ready/xpatready/actions/runs/47723243677) (d980a5a2a) | all before f341ee87d | BoldSign sandbox | failure (W2, the cause #5747 fixes) |
| GitHub walks-boldsign [47825035106](https://github.com/expat-ready/xpatready/actions/runs/47825035106) (after #5747, see the Update above) | 38064eb3a | BoldSign sandbox | failure: 11 PASS · 10 FAIL · 1 HELD; W2 PASS, W3 FAIL (second signer) |

Recording: the step screenshots, video and traces of the same 22 steps are in GitHub artifact `walk-j_54-f341ee87dba7a0b6c729ead38207b634ee1f769b` (16052952812) of run 47806273934 (screenshots are not committed: qa/**/*.png is ignored).

## What works on main (stand-in rail)
W1 one RETAINER request, client + firm signer. W2 the door (link, code, consent, session 200) and the client signs. W3 the firm signs last (SIGNED). W4-W5 sealed copy and audit file stored and downloaded, sha256 as stored. W6 listed on the person; the card says Signed and **now offers the signed copy (FO-5s step PASS, was HELD on 44dc58110)**. W7 an uploaded PDF to two people, each signs by their own link, filed on both, the prospect does not move. W8 a non-PDF 422 in words, no session 401. W9 the page offers Send for signature. No page error.

## Clauses (qa/clauses.tsv)
* Clause 1 — vendor sandbox: stays `confirmed` from the Mac hand walk (6 Dec, 7312709e); its GitHub proof (P-339), a green walks-boldsign run, is still missing: 47825035106 is red at W3 (see the Update).
* Clause 2 — any uploaded PDF: re-confirmed on 0a742972a by this report.

## Bugs
None new. 0 Blocker · 0 Critical · 0 Major · 0 Minor. QA-879 (j_54 cannot sign on BoldSign) stays open: #5747 fixed W2, and W3 (the second signer) needs the proposed fix row FO-6jb-f3. Its row is updated with run 47825035106.

## Not tested
* j_54 on BoldSign: this cloud copy has no BoldSign key, so it is read from walks-boldsign 47825035106 (Desk 3 dispatch). Its recording (artifact 16062198451) cannot be downloaded here, because the proxy refuses the artifact host.
* Headless 400/1024/1440 replay and axe: not re-run (no screen changed in the signing path since 44dc58110's walk; the changes since f341ee87d are the sample ribbon and words).

## Questions for the Lead
1. *(Answered: Desk 3 dispatched walks-boldsign, run 47825035106.)*
2. **Question for the tech lead:** I recommend opening fix row FO-6jb-f3 for the runtime lane (tests only, `j_54.ts`). Done when: replay W3 in artifact 16062198451, fix the driver from what the second signer's page shows, and walks-boldsign on main goes green. qa then scores R1.54 from that run.

## Suggestions
* *Later · Scaffolding:* the walks-boldsign workflow could run on the merge push of any PR that changes `tests/journeys/j_54.ts`, so a BoldSign fix is proven on its own merge without a hand dispatch.
