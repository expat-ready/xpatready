# qa explore — Client link (client questionnaire), 13 Dec 2026

Mode: `explore` (founder's charter: the least-tested area, every role, error paths, odd inputs, keyboard only, narrow screens; fix nothing). Main **e57e8e959** (origin/main at start). Isolated copy `qa_ex` on :4471 (Visitor visa released by `setup_visitor_visa.ts` 15/15 and `setup_vv_m3.ts` 44/46, the known QA-326), stopped at the end. US$0, no model call. Screenshots: `reports/2026-12-13-explore-client-link/` (git-ignored).

## 1. Why this area
Of the rows on `qa/CAPABILITIES.md` that are not Parked, the oldest scores are **C6.2** (client answers on a family link) and **C6.10** (confirmed by who answered), both last scored **1 Nov on 25cefb67**, six weeks and hundreds of merges ago. The only older rows (C1.7, C2.5, C2.7, C2.10, C3.9, 24 Oct) are Parked with the extension (P-102). C6.2 also has the fewest scored journeys: one pack in CI (`C6.2-application-type`), and the two checks its Works cites run in no CI job (QA-1146). The Client link is the one module a client touches, so it is where a real person meets the product first.

## 2. Verdict
**Not ready to re-score as Works without fixes.** The client journey completes (questions save, resume, refuse bad input on the field in words, wrong roles are refused, axe clean at 400 and 1440 px, no sideways scroll at 400 px), but one Major makes every adult answer a required question that has no true answer (QA-1140), and C6.2's own evidence is red (QA-1146). No Blocker or Critical. **New: 1 Major · 6 Minor (QA-1140 to QA-1146).** No row status changed (explore mode; C6.2 and C6.10 stay Works until a re-score on a pack in CI).

## 3. What I tried (charters), and what happened
Family case: Client A (40), Partner (38), Child 10, Child 19; parents' parts appear for each person.

| Charter | Result |
|---|---|
| **Roles by URL** | Client B on Client A's questionnaire: "This questionnaire is not available to you · No such case." (404, nothing leaks). Author and Approver: 403 by API; the page offers "Continue as Case officer". Case list as Client A: "Cases are for the case officer". A made-up case id: the same not-found words. **Works.** |
| **API, odd inputs** (PUT answers as Client A) | Non-Latin name, out-of-list code, country "Narnia", Yes/No "maybe", 600 characters (max 500), negative money: saved and flagged on the field (three-tier: save and say what to fix; the fill re-checks, `engine/runtime/forms.ts:91`). Control characters: refused 400 in words. Not JSON, an array, a missing `expectedId`: 400 in words. A fact the release does not ask: 404 in words. Another subject id / not a uuid: "That person is not on this case." Client B: 404; Author: 403. A fact the officer enters (date of birth): 403 "The officer enters this fact from a document or record." **Works**, with two gaps: no end-before-start or future check on periods other than the visit (**QA-1142**), and -500 described as "0" (**QA-1144 a**). |
| **Stale version** | Officer changes an answer while the client has the part open, then the client saves: 409 "Someone changed this answer after you opened it; the newer answer is shown." on the page; the officer's answer stays (`tests/qa/qa_cl_stale.ts`, PASS). Two tabs of the same client: the second tab's later choice wins, two rows in the chain; the page refetched on focus, so the person saw the first value before choosing. **Works.** |
| **Double click** Save and continue | One answer written (18 → 19 rows), one move to the next part. **Works.** |
| **Empty save** | Error summary "Check these answers" with focus on it, each message on its field ("Answer this question, or leave it for now."); but "✓ Saved" shows too (**QA-1144 c**). |
| **Keyboard only, 400 px** | Part 1: Tab order radio → Why we ask → … → Save and continue → Save and come back later; radios in named groups. List parts: focus lost after Add an entry and Remove (**QA-1141**). |
| **Narrow and wide** | Parts 1, 2, 3, 4, 7, 9, 12, 17, 22 at 400 px: scrollWidth 400, axe (WCAG 2.2 AA) clean; part 1 at 1440 px clean. 200% zoom: covered by 400 px reflow (not walked separately). |
| **Back, reload mid-part** | The page's Back saves the typed answer (it comes back with its problem flagged). A reload drops unsaved typing with no warning (expected; not logged). |
| **Bad links** | `/link` with no token, a made-up token, `#t=<script>`: "This link does not work. Ask whoever sent it for a new one." (heading "This link no longer works" for the made-up one). `?part=999` opens the last part; `?part=-1` / `abc` open part 1. **Works.** |
| **Questions asked** | Adults asked the required "If under 18" pair (**QA-1140**). Province lists show codes (**QA-1143**). Known and not re-logged: the 10-year-old's marriage and employment questions (QA-439 family), "Declared: … it fills the forms now" shown to the client (QA-435), tab title "ExpatReady" (QA-390). |
| **C6.10 underneath** | Client A answers "occupation" for each person: own and the 10-year-old's are DECLARED, confirmed; the spouse's and the 19-year-old's are DECLARED, mark `by_principal`, not confirmed, fill now ("confirmed before filing"); a parent's waits for the officer's "Confirm section". This is P-242; C6.10's row still says P-78 (**QA-1145**). |

## 4. Underneath
* `tests/runtime/check_runtime_r1c.cjs` (C6.2's cited browser journey): **134/136**; a second run on the same copy **17/19** (stops at `getByLabel('What is the main purpose of the visit?')`). `tests/runtime/check_runtime_r1a.ts` (asked once per person): **97/99**. Both green on 1 Nov; neither runs in CI (**QA-1146**).
* Data: answers in `client_canonical_answer`, a superseded chain per fact; stale write refused; double click writes once.
* Not run: c8 coverage, `run-suites.sh`, graph (explore mode, one area); the shared demo :4400 (no demo runs in a cloud copy).

## 5. Bugs (new)
| ID | Type · Severity | One line |
|---|---|---|
| QA-1140 | UX · **Major** | Every adult must answer two required "If under 18" questions; "travelling with" has no true answer for an adult |
| QA-1141 | UX · Minor | List parts lose keyboard focus after Add an entry and Remove; next Tab lands on the destructive Remove |
| QA-1142 | Gap · Minor | End-before-start and future starts unchecked for every period except the visit |
| QA-1143 | UX · Minor | Province choices show AB … YT codes |
| QA-1144 | UX · Minor | Three untrue messages: -500 "is 0", month hint vs message format, "✓ Saved" on an empty save |
| QA-1145 | Conflict · Minor | C6.10's row tests P-78; the app follows P-242 |
| QA-1146 | Bug · Minor (test) | C6.2's cited checks are red on main and outside CI |

Replayable check: `studio/tests/qa/check_qa_client_link_explore_1213.ts`, **5 FAIL** twice on e57e8e959 (QA-1140, 1141, 1142, 1143, 1144 a); passes when they are fixed. `studio/tests/qa/qa_cl_stale.ts` passes (a guard for the stale-answer rule).

## 6. What I could not test
Partner's and Child 19's own links (C6.16 code flow; scored 10 Nov with 74/74, only the bad-token door re-tried here); real phones and screen readers; 200% zoom as its own walk; the demo on :4400.

## 7. Questions for the Lead
1. QA-1140: is the fix in the sample configuration (an ask condition "under 18" on both facts, and "Not applicable" on "travelling with"), or does the product need an age condition it lacks today? It is the forms lane's either way; the demo seeds the same set.
2. QA-1145: reword C6.10 to P-242 (fills now, marked "answered by the principal", confirmed before filing)?
3. QA-1146: retire `check_runtime_r1c.cjs` / `check_runtime_r1a.ts` and move C6.2's evidence to a pack that runs in CI, or fix them? Until then C6.2's Works rests on a 1 Nov run.

## 8. Suggestions (never built by qa)
* One end-after-start rule for every from/to pair, as data (*Needed for the proof*, *Capability*).
* A C6.2 pack in nightly on the checkpoint: one person per role, invalid input, list add/remove by keyboard (*Needed for the proof*, *Scaffolding*).
* Province and territory names from the list's own words (*Later*, *Capability*).
