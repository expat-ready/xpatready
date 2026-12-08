# PL-16 CLIENT-WORDS: fresh whole-head review (REVIEW.md §6, P-293)

Head `cb330a5a7a3baa7399e71a63cd6fc67997c858d0`, PR #5900, the whole change against the merge base `8dcbd81389`. This reviewer had no earlier round on this PR and read the earlier review.md and break-report.md only after forming this view.
Isolated copy `fr_pl16` on :4491, live AI off, US$0. Journey report: `journey-test-reviewer-2026-12-08-fresh.md`.

**1 Important, 3 Nit, 1 Pre-existing**

## Evidence run
* `tsx studio/tests/check_pl16_client_words.ts 4491 xr_studio_fr_pl16`: **50/50 passed** (1,628 client questions on 5 pathways, 0 over 20 words, 0 starting "Whether"; 44 country fields with lists; the Agent view's label equals the client's `official` everywhere).
* `graph.mjs --check`: G1 0, G2 0, G4 0, G5 0.
* All 331 client wordings on the 5 pathways checked against their official text (dumped from `GET …/questionnaire` as Client A). All 43 `DRAFTED` lines keep the official meaning: a Yes still means the form's Yes, and nothing is narrowed (the military, gender-identifier, research and lived-elsewhere lines hold their covered words).
* Filler coverage by script (`codeFor` over each official list): each picked key fills its own box on IMM 5257, 1294, 1295, 1344, 5710 and 0008, missing only `EUE` on non-5257 travel lists. IMM 0008 DEP misses 49–61 names, which the PR body already names. The release conditions on these facts are only `passport_country_of_issue` = "ISR" / "TWN", and both work from the pick list (walked).
* The changed shared lookup `TRAVEL_DOCUMENT_LINE` checked against `ISO3`: one difference ("GBR" → "UK - British citizen"), which fills better than before. The only one-letter key is "D" (Germany), and it matches nothing outside country boxes.

## Findings
**I1, Important: client wording and IRCC's country lists are engine constants, not release content** (bug class: content as code constants; STANDARDS §3.1 [M] "Content is data, never constants; no immigration values in code", §3.7 [M] "Released means frozen; cases pin the release they started on", §3.8 [M] "AI proposes with evidence; a person accepts; only release publishes").
* `studio/engine/runtime/client-words.ts:212-256`: 43 client wordings of IRCC questions sit in a code table (`DRAFTED`). `studio/engine/runtime/country-lists.ts` holds the IMM 5257 (09-2023) lists of values (an immigration value) as constants. `case.ts:475` and `case.ts:181` read both at render time, never from the case's pinned snapshot.
* Effects:
  * (a) A case pinned to a release gets new client wording or a new country list whenever this file changes. A regenerated list for a new IMM 5257 edition changes the choices and the filler (`p5/transforms.ts:90`) for cases filed on the old edition.
  * (b) No person accepts a wording, and no release publishes it.
  * (c) `DRAFTED` beats the author's configured placement wording: `clientQuestion` returns the drafted line before it reads `q.label`, and `q.label` is `p.question_text` when the author set one (`engine/render.ts:334`). An author's approved `question_text` for any of the 43 facts never reaches the client. None of the 43 has one on this checkpoint today; 24 other placements do.
* The concept says the same: UX-10 in `design/ux-2026-11-11/03-plan-to-9.md:56` builds it as "F (wording content as data, AI-drafted, a person accepts, P-8 of STANDARDS §3)", and UX-11 (`:57`) as "F (country master)".
* Fix, any one of these:
  * (1) Carry the client wording on the placement (or field) in the release snapshot and the country lists on the `country` answer list the snapshot already has (`case.ts:432`). Keep `toWhom`/`yesNoQuestion` as the rendering rule, and keep `DRAFTED` and the generator only as the seed an author accepts.
  * (2) At minimum, never let `DRAFTED` override an authored `question_text` (`clientQuestion` only when `!q.asked`), and pin `country-lists.ts` by edition, keyed by the release's form edition. Then the Lead records the remaining deviation from §3.1 and §3.8 with its follow-up row.
  * (3) The Lead accepts the deviation in `challenge.md` with a one-line reason and an X-row.

**N1, Nit: "Why we ask" quotes a different wording of the gating question** (bug class: inconsistent wording; rule 99). The client is asked "Have you ever used another name (nickname, maiden name, alias)?". The follow-ups' "Why we ask" says: Asked only when "Have you ever used any other name (e.g. Nickname, maiden name, alias, etc.)?" is Yes (26 questions). The national-ID follow-ups do the same: their "Why we ask" quotes "Do you have…", while the client's question reads "Do you hold…" (52 questions). The cause is `client-words.ts:276-285` (`clientWhy` keeps render.ts's quoted text). Fix: put the quoted question through `clientQuestion` as well.

**N2, Nit: the rule leaves staff phrasing in client labels** (bug class: jargon on client screen; rule 99): "between you and the form subject" (`relationship.relationship_start_date`), "Length of stay of one trip, as stated by you" (`person.trip_length_of_stay`), "during one personal history period". Fix: drafted lines or one more rule for "form subject" and "as stated by".

**N3, Nit: the meaning-kept test covers 4 of 43 drafted lines** (bug class: test covers a sample). `tests/check_pl16_client_words.ts` (the `keeps` list) checks only I2–I5. P-170 is the row's hard constraint. Fix: one covered-words list per drafted fact. The scan already holds the official text.

**P1, Pre-existing: an official label carries a file name.** `case.caq_number` reads "… (CAQ) number (as asked on imm1294e.pdf)" for staff and client alike (library meaning; this PR passes it through). Log it for a library-wording row.

## Done when
| Done when | Proved by | Holds |
|---|---|---|
| No client question over 20 words | API scan, 1,628 questions; the mutation named in the PR body; scan fail case | Yes |
| The three country fields are pick lists | 44 fields with a list of ≥ 200 entries; browser `<select>` at 1440/375; walked again at 400/1024/1440 | Yes |
| Staff views keep IRCC wording | Agent label = client `official` on every question; long IRCC wording still present; walked as officer ("Whether the person …" shown, no "Why we ask") | Yes |
| P-170: client wording never changes the meaning | All 43 drafted lines read by hand: kept. Test covers 4 (N3) | Yes, by reading |
| P-319: no form number or combination key in engine code | `client-words.ts`, `country-lists.ts`, `transforms.ts`: form numbers only in comments; the generator is a tool | Yes |

## D1–D20 (client question page)
D1 8, the row's three Done-when lines hold · D2 8, one live row per fact after save; an off-list answer is kept, never lost · D3 6, I1: wording and lists not from the library or release · D4 9, ISR/TWN conditions work from the pick · D5 9, reload keeps values; save is idempotent · D6 5, I1: no accept step, no review date on wording · D7 N/A, no AI · D8 8, "Answering for Sample Spouse A" with "they" · D9 8, Save and continue · D10 8, "you" questions (N2) · D11 8, the saved value is shown, the off-list one says so · D12 8 · D13 9, axe 0 at 400/1024/1440, keyboard type-to-pick and Enter on "Why we ask" · D14 8, team Select and FoldOut · D15 9, part open 1.2 s, save 136 ms · D16 8 (N3) · D17 simulated only · D18 8, the form's own words one tap away · D19 8, pick → condition → filler · D20 simulated only.

## BIC scorecard (client question page; the rest N/A here)
BIC-01 N/A, not changed · BIC-02 Met: every question shows "Why we ask" with the forms or rule (screenshot `j1-israel-1440`) · BIC-04 Partly: pick lists refuse typing; an off-list answer is kept and marked, with no field check (PR body P1) · BIC-11 Met: one primary per part · BIC-13 N/A, not changed · BIC-14 Met: "Why we ask" opens by keyboard · BIC-18 Met: "(not on the list)" and "(as saved: ISR)" states · BIC-19 Met at 1440/1024 · BIC-20 Met: keyboard, axe 0, no sideways scroll at 400 px (stands in for 1024 at 200 %). BIC-03, 05–10, 12, 15–17 N/A: not on this screen's change.

## Journey score: 9/10 (pass), reviewer role; details in the journey report.

## Could not check
A real screen reader; an intended client's unaided walk (D17, D20 stay with the founder). The officer case page failed `JOURNEY_STRICT` once on CLS > 0.1 (not on the first run). That page is not in this diff, and the base was not run to compare, so this is not a finding.

## Questions (left-out work, P-582)
* For the Lead: I1's fix path ((1) data now, or (2)/(3) with an X-row).
* The PR body's own leftovers: PL-16b (other country fields), IMM 0008 DEP spellings, the "choose from the list" field check.

**Verdict: Block** (REVIEW.md "Changes": one open Important, I1, with clear fixes; Approve after I1 is fixed or the Lead records it as resolved.)

Fresh reviewer: Changes cb330a5a7a3baa7399e71a63cd6fc67997c858d0

## Round 2 (diff only: `cb330a5..a7d10c592104c693b58fad46d8d4cd74472b056a`)
**0 new Important, 0 new Nit, 0 new Pre-existing.** I1 is still open, waiting for the Lead's acceptance.

Evidence: I rebuilt `fr_pl16` on :4491 from a7d10c5. `check_pl16_client_words.ts` passed **54/54**, including the 4 new checks. I re-dumped the client views on the 5 pathways: every quoted question in "Why we ask" now reads as the client was asked it ("Do you hold a national identity document?", "Have they ever used another name …?"), and no label keeps "as stated by" or "personal history period". The copy is stopped.

| Finding | Status | Evidence |
|---|---|---|
| I1 (c): drafted wording overrode an author's `question_text` | **Fixed**, root cause | `client-words.ts:142` (`DRAFTED[fact] && !a.authored`). `case.ts:485` passes `authored: q.asked`, which is true only when the placement has `question_text` (`render.ts:334`). The pure test and its fail case pass. The `case.ts` wiring is one token and no checkpoint fact exercises it end to end (no drafted fact has `question_text` today); I read it and it is correct. |
| I1 (a), (b): wording and country lists are engine constants, not pinned to the case's release, with no accept step (STANDARDS §3.1, §3.7, §3.8 [M]) | **Not fixed; set out for the Lead** in `challenge.md` | The reason is sound: the lists come from IMM 5257, and 3 of the 5 pathways do not file it, so pinning by that edition would remove the lists where they are needed. Real pinning needs release content and the library (proposed row PL-16c). This is a deviation from three must-meet standards. **Accepting it is the Lead's call, not the reviewer's**, so I1 stays open until the Lead writes an acceptance line in `challenge.md` (or on the PR) and adds the PL-16c row. No more code is needed from the builder for this PR once that line exists. |
| N1: "Why we ask" quoted the form's wording | Fixed | `case.ts:436-445` `gateWords`, `client-words.ts:155-157`. New scan check plus a mutation in the PR body; checked live (above). |
| N2: staff phrasing | Fixed in part; reason accepted | "as stated by …" and "one personal history period" are gone (pure test, live scan). "Form subject" is left for the immigration expert's review of the Sample wording: accepted, it is a Nit. |
| N3: the meaning test covers 4 of 43 | Not changed; reason accepted | All 43 were read by hand in round 1 and stay Sample until the expert's review. It is a Nit. |
| P1: CAQ label has a file name | Logged for the library's wording owner | Not this PR. |

New code in the diff, checked: `gateWords` is defined before `youAre` but is only called after it, so it is not read before it exists. It rewords only quoted text ending "?" when the condition reads exactly one fact; quoted document names and values stay as they are (live list above). `officialOf` takes the first question per fact. Its `label` and `asked` come from the placement and do not differ by person, so this is safe.

**Round 2 verdict: Block.** This is REVIEW.md §6.3: an Important still open after round 2 is a Block, and the tech lead decides. The only thing left is the Lead's decision on `challenge.md`. If the Lead accepts it there with the PL-16c row, I1 is resolved and nothing else stands in the way of Approve. If the Lead rejects it, I1 needs the release-content fix in this PR.

Fresh reviewer: Block a7d10c592104c693b58fad46d8d4cd74472b056a
