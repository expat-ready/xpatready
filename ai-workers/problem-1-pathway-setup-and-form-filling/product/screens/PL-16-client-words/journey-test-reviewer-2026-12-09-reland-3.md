# Journey test, reviewer role: PL-16-RELAND (head 9ae7d5a3e5ab295483d39367349b6593fb3b5c32), 9 Dec 2026

Scope: since fresh review 2's walk (`journey-test-reviewer-2026-12-08-reland-2.md`, 9/10), the commits since `9c226e7` change only the shared
test helper `acceptance/lib/m3.ts`, the PL-16 check and records. Nothing a person sees has changed. So this round replays the journeys as scripted
checks on isolated copies; there is no new headed walk.

## Journeys (client, Client A; case officer)
1. Main: Client A opens a Visitor visa case's Personal details, reads "you" questions with "Why we ask", picks India from IRCC's citizenship,
   birth and passport lists, saves it, and India reads back in the client's and the Agent views. `check_pl16_client_words.ts` API part: pass.
2. Alternate: Kenya / "KEN", from the middle of the list, are saved and read back as themselves, and fill IMM 5257's "KEN (Kenya)" line. Pass.
3. Error: a saved value not on the list is shown "(not on the list)", never swapped for another country (pure part plus the off-list option in
   `questionnaire.tsx`). Pass.
4. Across the boundary: the Visitor visa pack's release-owned list feeds the IMM 5257 review sheet. The saved paid review still matches
   (`check_c75_saved_run_tripwire.ts` 22/22) and the prepare flow works (`check_vv_prepare_api.ts` 40/40).
5. Staff view: the Agent view keeps IRCC's words (pl16 "staff views unchanged"). Pass.
6. Screen sizes and access: pl16 browser part at 1440 and 375 px, axe 0 serious or critical. Pass. qa395 q8a counts 9/9.

## Data underneath
The answers are read back through GET …/questionnaire as the client and as the officer. The value saved is exactly the value put. No Afghanistan
or AFG appears on the configured checkpoint's case.

## Break it
* A release list made from library keys (`afghanistan`, `india`) for citizenship or passport: the Sample value is the first entry, as on main
  (pl16 new check). That is intended, not a bug (review-reland-3).
* A wrong role by URL, two tabs, or hostile text: not re-run. Nothing in this diff touches those paths.

## Score
| Criterion | Score | Evidence |
|---|---|---|
| task completed | 1 | journeys 1-2 pass |
| next step obvious | 1 | unchanged screen; earlier walk |
| plain words | 1 | "you" questions, 20 words or fewer (pl16 scan) |
| feedback and state | 1 | saved value shown; off-list value named |
| correct data | 1 | India in, India back; KEN fills its own line |
| error recovery | 1 | off-list value kept, never swapped |
| accessibility and screen sizes | 1 | axe 0 at 1440 and 375 px |
| speed | ½ | r1c's 1 s first-view line is over budget on cloud machines (pre-existing, main too) |
| visual quality | 1 | unchanged from earlier walk |
| trust and sources | 1 | IRCC lists cited in `country-lists.ts`; the form's own words one tap away |

**9/10, pass** (8 or more, no 0). Speed would rise once the r1c budget line is settled on CI hardware.

Could not test: a headed human-like walk this round, a real screen reader, and an intended user's unaided walk (D17 and D20 stay with the founder).
