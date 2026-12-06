# Review, round 1: FO-6jb (R1.54, e-signature with evidence: j_54's BoldSign mode and walks-boldsign.yml) at 27909beb

**2 Important, 2 Nit, 1 Pre-existing.** Risky PR (a workflow that holds a secret, REVIEW.md §5): each Important must be fixed or resolved with a one-line reason before Approve.
Reviewer: a fresh context that did not build this. Branch claude/clever-mayer-d4akf1, diff `origin/main...27909beb`. Live AI off, US$0, no BoldSign call made (no key here: the BoldSign rail was judged by reading).

## Done when, checked
| Brief line | Result | Evidence |
|---|---|---|
| j_54 passes on the stand-in twice on fresh copies | **Met** | Copy rev_j54 :4473: 21/21 PASS, 1 HELD (W6 card button, P-916's narrowed Done when), exit 0. Copy rev_j54b :4474 (a new database): the same, exit 0. Every line says `[rail: stand-in page]`; the last line says `J-54 ran on the stand-in page (rail)`. |
| j_54 signs on the BoldSign sandbox when the key is present | **Not run (no key); read** | The rail choice, W1's check of provider BOLDSIGN with a real document id, the relay and the vendor-page clicks read correctly against `adapters/boldsign.ts` (signer address, header format, event shape). The first dispatch proves the vendor-page clicks, as the header says. See I1 for the call budget. |
| Workflow: environment boldsign-test, main only, key as a secret, never printed | **Met** | `walks-boldsign.yml:28,35,38,58`; key only in the walk step's env; webhook secret made and masked in that step (`:69`); `write-token.py --rev 27909beb`: 21 workflows, 0 findings. |
| Secret-workflow checklist: no GITHUB_ENV, paths, clean-up | **GITHUB_ENV and paths met; clean-up not met (I2)** | `check-walks-boldsign.sh`: 27/27 PASS. I mutated the file four times (a push trigger, a GITHUB_ENV write, `if: true`, `if: success()` on the later steps): each was caught (26 passed, 1 failed). "Paths": dispatch only, so there is no push paths list to keep, and the reason is in the header (`:7-8`). Accepted. |
| Relay on Lead 32's three conditions | **Met** | `check_boldsign_relay.ts`: 11/11 PASS. Its events pass the real `verifyWebhook`. A wrong secret is refused. It sends only the signer statuses BoldSign reports. A refused delivery is sent again, nothing is sent on a 401, it revokes only an envelope in progress, and no secret appears in a log line. |

## Findings
**I1. Important: the BoldSign rail has no cap on vendor calls, but the sandbox has an hourly limit.** Bug class: unbounded vendor polling.
* `j_54.ts:193-195`: `signBoldSignPage` reads `/v1/document/properties` once per loop (`vendorSigned`), every 1 to 3 s, for up to 150 s per signer.
* `j_54.ts:226`: `until(...relay.poll...)` reads it again every 400 ms (`runtime/api.ts:24`) for up to 60 s.
* There are four signers (A, the firm, B, C) and no counter.
* qa's sandbox walk counted about 22 app calls without this polling, and noted the limit ("Under 50 per hour", qa report 2026-12-06). The header claims "about 25 sandbox calls" (`walks-boldsign.yml:7`), and the dispatch-only design rests on that claim. A clean walk likely goes over 50. One stuck vendor page alone makes 50 to 75 reads.
* Then 429s make `state()` return null, and the adapter's own calls (`embeddedLink`, `fetchFiles`) fail as BoldSignFailed. The run fails for a reason it does not name, and it uses up the hour for the next run.
* **Fix:**
  * Read the vendor state only after a Finish/Yes click, and at most every 10 s.
  * Make `until` use a slower pace on this rail.
  * Count every call the relay makes, stop in words at a budget (for example 40, below the limit, leaving room for the adapter's calls), and print the count on the last line.
  * Add a case to `check_boldsign_relay.ts`: the budget stops the polling.

**I2. Important: no clean-up on a signal. This is the checklist's "clean-up" item (Copilot 4 on #3636, `R1.91/review-part1-walks-stripe.md:158-175`).** Bug class: clean-up skipped on SIGTERM.
* j_54 withdraws open envelopes only in its `finally` (`j_54.ts:360`). walk.mjs's 40-minute limit sends SIGTERM, and a cancelled Actions run sends SIGINT then SIGTERM. record.ts's SIGTERM handler (`record.ts:126`) then exits, `finally` never runs, and the envelopes stay InProgress on the shared sandbox account.
* j_91 handles this case: once-handlers for SIGTERM/SIGINT print a FAIL line, run the bounded clean-up, then exit 143/130 (`j_91.ts:66-72`).
* `check-walks-boldsign.sh:81` checks only the `finally`, so its "clean-up" PASS proves less than the header (`walks-boldsign.yml:16`) says.
* **Fix:**
  * On the BoldSign rail, add j_91's handler: a FAIL line, the same revoke clean-up bounded within walk.mjs's 120 s gap between TERM and KILL, then exit 143/130.
  * Make check item 5 also require the handler.

**N1. Nit: "every line names the rail" misses one line.** `j_54.ts:359` `"J-54: no page error…"` does not match `/^J-54 /` (`:69`), so it has no `[rail: …]` tag. Fix: match `^J-54[: ]`. Bug class: incomplete prefix.

**N2. Nit: wrong comment.** `j_54.ts:148` says the BoldSign rail allows "BoldSign's own hosts only", but `VENDOR_BLOCK` (`:143`) aborts only `signing.fake.invalid` and allows every other host. Fix: correct the comment, or add an allowlist. Bug class: comment contradicts code.

**P1. Pre-existing: W2/W7 open the public door by API, not by the door page.** `j_54.ts:235-243`: code, verify and consent are `fetch` calls, and the browser goes straight to the session URL. qa's sandbox walk went through the door page that frames BoldSign. Not this PR. Logged for a later journey row. Bug class: API shortcut in a journey.

## Questions (left out; the Lead's to row, P-582)
1. The founder's settings step: create the environment boldsign-test (deployment branches: main only) and add PLATFORM_BOLDSIGN_API_KEY. The workflow is a pipeline file, so the founder merges it.
2. On walks.yml and nightly, W1 is now green on the stand-in (it was an honest FAIL, "part missing"). R1.54 needs one green dispatch of walks-boldsign before qa moves CAPABILITIES (P-339: Works needs a green pack on GitHub).
3. `check-walks-boldsign.sh` runs only inside the dispatch job, as `check-walks-stripe.sh` does: no PR-time CI runs it. The same as the model, so not a finding.
4. Vendor-page clicks (`signBoldSignPage`) were written without seeing a live page. The first dispatch either proves them or names the step that stops.

## Screen-review frame (skill sections that do not apply)
* There is no screen, so D1-D20 and the BIC-01-BIC-20 table are N/A: the diff is a journey, a test helper, a self-check and a workflow, with no web or API code.
* graph.mjs was not run: it rewrites `qa/GRAPH.md`, and this review may edit no other file.
* Capability vs scaffolding (P-33, a step that works only through scaffolding is a finding): the relay is a stand-in for the webhook leg, which Lead 32 allowed on three conditions (all met, above). The live webhook is a staging item.

## Journey score (reviewer role; one score per check)
**8/10, pass (no 0).** Full report: `screens/FO-6jb/journey-test-reviewer-2026-12-06.md`. The half points come from I1 (speed), I2 (error recovery), the unrun BoldSign rail (correct data) and the absence of an axe run (accessibility, outside this diff).

## Could not check
* The BoldSign rail end to end: no key here, and no network calls to BoldSign allowed.
* Whether BoldSign's embedded link opens outside our door frame.
* actionlint is not installed here. The YAML parses, and write-token.py passes.

Verdict: Changes 27909beb606de1efbe243fc8e7f234e51c601e30
