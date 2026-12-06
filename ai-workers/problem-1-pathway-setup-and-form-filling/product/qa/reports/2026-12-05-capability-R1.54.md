# qa capability R1.54: e-signature with evidence; send any document (5 Dec 2026)

Run: `/qa capability R1.54` at Lead 23's request (5 Dec), cloud qa lane, Opus 5.5. main **7b671f0ae**, isolated copies on :4473/:4474 only, live AI off, no vendor call, US$0.
Scored against the **Done when as narrowed by P-916** (founder, 5 Dec, "Approve all"; `history/lead23-2026-12-05-b5-minimal-done-when.md` on lead-backup/2026-12-05-lead23): "A BoldSign sandbox signing returns the signed file and evidence into the person's documents; any uploaded PDF can be sent". The retainer card's "Signed copy" button (FO-5s) moved to R1.54-later.

## Verdict
**Partial, parts missing: FO-6v part 2 (BoldSign wired into the app; QA-851). Clauses 1/2 confirmed (50%).**
* Clause 2, "any uploaded PDF can be sent": **confirmed**. j_54 W7: an uploaded PDF is sent to a prospect's two people (one OTHER request), each signs by their own emailed link, and the sealed copy is filed and hashed on both people. The prospect does not move. W8: a non-PDF is refused in words (422), and no session gets 401. W9: the prospect page offers Send for signature.
* Clause 1, "a BoldSign sandbox signing returns the signed file and evidence into the person's documents": **not confirmed**. The return path works on the signing fake: W4 signed file stored, hashed and downloaded with sha256 equal; W5 evidence the same, with the consent version; W6 the person's documents list the signed copy. **But BoldSign itself cannot sign anything on main.** `boldSignSigning(...)` (#4584) is called only by its own stand-in test. `api/src/features/front-office-signing.ts:39` binds only `fakeSigning`, and only on a local copy. FO-6v's own row note says "Not bound yet: the chooser, a webhook secret setting and the raw webhook body are the next part". No BACKLOG row or PR names that part (search: open PRs for FO-6v or BoldSign: none).

## Runs: `tests/journeys/j_54.ts` (unchanged)
| Run | Copy | Result | Failing steps |
|---|---|---|---|
| run1 | fresh `j54run1` :4473 | 19/21 (`2026-12-05-capability-R1.54/j54-run1.txt`) | W1 (provider FAKE, not BOLDSIGN) · W6 card button |
| run2 | fresh `j54run2` :4474 | 19/21 (`j54-run2.txt`) | the same two |

W6's failing step is the retainer card's signed-copy button: **R1.54-later under P-916**, so it no longer counts against this row. Its other W6 step (the person's documents) passes. j_54's labels still name FO-5s and "held P-561"; they will be tidied when FO-6v part 2 lands.

## Disagreement (never deviate silently)
Lead 23's table lists only "the Mac sandbox run (W1, key already at xr/staging) + qa walk" as still to build, and forecasts R1.54 "likely" by 7 Dec. **The key is not enough:** with `PLATFORM_BOLDSIGN_API_KEY` set, the app still binds the fake, and W1 still reads provider FAKE. A builder part is owed first: FO-6v part 2 (choose BoldSign when the key is set; the webhook secret setting; the raw webhook body to verify `X-BoldSign-Signature`). That part, not the key, is what holds this row. Logged as **QA-851** (Gap, Major, runtime).

## Question for the tech lead: W1 sandbox run
No command on main runs a BoldSign sandbox signing today, so there is nothing for the Mac to run yet. Once FO-6v part 2 merges (the adapter chosen when the key is set), the W1 run on the Mac is:
```
cd prototype && KEY="$(aws secretsmanager get-secret-value --secret-id xr/staging/PLATFORM_BOLDSIGN_API_KEY --query SecretString --output text)" && zsh studio/tools/isolated.sh j54 4454 start --ttl 30 AI_LIVE=off PLATFORM_IDENTITY=local PLATFORM_BOLDSIGN_API_KEY="$KEY" && trap 'zsh studio/tools/isolated.sh j54 4454 stop' EXIT && npx tsx --tsconfig studio/api/tsconfig.json studio/tests/journeys/j_54.ts j54 4454
```
That is a sandbox call (free, no priced call). W1 passes when the request reads provider BOLDSIGN, and W2-W6 must then pass on the vendor's sandbox, not on the stand-in page. Part 2 may need to change j_54's W2-W3 signing step (the vendor's embedded page instead of the copy's stand-in page). The builder states that in its PR.
Do you want FO-6v part 2 written as a BACKLOG row for a runtime lane now (size S-M by its note)?

## Bugs
0 Blocker · 0 Critical · 1 Major (**QA-851**, new, Gap) · 0 Minor. QA-786 stays closed.

## Not tested
The vendor's sandbox (above). A headed walk (cloud copy, no display). The shared demo :4400 (not reachable from this copy). Graph and coverage were not rerun (capability mode, two rows).

## Suggestions
* FO-6v part 2: bind the BoldSign adapter by configuration (*Needed for the proof*, *Capability*).
* Tidy j_54's step labels to P-916's narrowed text (*Later*, *Scaffolding*).

## Lead's answers (#5038, 5 Dec)
QA-851 confirmed: R1.54 stays **Partial, parts missing: FO-6v part 2** (bind BoldSign through the chooser, the webhook secret setting and the raw webhook body). The Lead writes the runtime row and starts a lane.

**Hand-over:** R1.54 is recorded as Partial, parts missing FO-6v part 2. Next: when part 2 merges, the Lead runs the Mac W1 command above (sandbox, free), and qa re-scores clause 1 with that output plus j_54 twice.

## Re-check, 6 Dec (Lead 38's ask on #5038; main fb52067a4)
* **FO-6v part 2 merged** (a76f916bb, 5b34d5f4a): BoldSign is chosen when the key and the webhook secret are set. **QA-851 is closed**: `check_fo6v_bind.ts` 12/12 twice here (chooser, settings, raw body, stand-in page). Its database half stops in the cloud copy on the Mac-only `/opt/homebrew` dropdb path; the merge's CI covers it.
* FO-6jb (#5316) has merged: j_54 runs on the BoldSign sandbox when the key is present. **R1.54 is now scored by #5288** (the Mac's BoldSign walks, QA-878..880). This PR leaves the R1.54 row and clauses as main has them, to avoid a duplicate verdict.
