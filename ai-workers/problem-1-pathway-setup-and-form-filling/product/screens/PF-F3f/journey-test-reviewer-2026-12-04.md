# PF-F3 part 6 (a file's scan state in words) — journey test, reviewer, 4 Dec 2026

Code at `6c590999d8a66e151bc07db36193001edd83cbd1`. **This item has no screen.** The PR says no screen reads the route
yet (the case side's checklist line will). So there was no browser walk, no Playwright replay, no axe check and no width
check. Each journey was run as an HTTP call against the check's own Nest app (a free port it picks, scratch Postgres
:54329), and the database was read underneath. :4400 was never used.

## Journeys
1. **Main path (case officer, firm A):** "Has my client's upload been checked yet?" GET the state of a file while
   SCANNING → 200 "Checking for viruses…". Once CLEAN → "Clean". Held as written.
2. **Alternate (scanner down):** a SCAN_PENDING file → "Checking for viruses…", never worded as clean (AG-9-55). Held.
3. **Infected file (staff):** a QUARANTINED file → "Removed — infected file", with no signature name. Held.
4. **Client view (through the service; there is no client route yet):** "Uploaded ✓" for SCANNING, SCAN_PENDING and CLEAN;
   "This file could not be accepted" for QUARANTINED. Held.
5. **Error, bad input:** `..`, upper case, a missing key and an empty key → 400 with a plain sentence. Held.
6. **Wrong firm:** firm B asks for firm A's key → 404 "No such file.", the same answer as an unknown key. Held.
7. **No session:** → 401, and the answer says nothing about the file. Held.
8. **Wrong role (Billing / Finance only, no document keys):** → **200 with "Removed — infected file". Failed**
   (review.md finding 1).

## Data underneath
Read only: the route writes nothing. `plat_file.scan_state` matches the stored state in each staff answer. No audit line
is expected for a state read; the platform's request log line has firm, route and status, and no key or words.

## Break it
Spaces around the key → trimmed, 200. An unknown but valid key → 404. A Billing / Finance session reading another case's
quarantined file → 200 (journey 8). Latency was 7-25 ms per call in the request log.

## Score (0, ½ or 1 each)
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | Journeys 1-4, check ST1/ST2 |
| Next step obvious | ½ | No screen yet; the answer is words only, with no next action (the checklist line will add it) |
| Plain words | 1 | AG-9-55's exact text; the 400 says what a key must look like |
| Feedback and state | 1 | Each of the four stored states has its own words |
| Correct data | ½ | Right state and words; but the wrong role is not refused (journey 8) |
| Error recovery | 1 | 400 in words, 404 the same either way, 401 |
| Accessibility and screen sizes | ½ | Not testable: no screen (not scored as 0) |
| Speed | 1 | 7-25 ms |
| Visual quality | ½ | Not testable: no screen |
| Trust and sources | 1 | Words cited to AG-9-55 and AG-09's file-states list in `words.ts` |
| **Total** | **8 / 10** | Pass line met, no 0; finding 1 still blocks Approve |

Fixes that would raise the score, most valuable first: (1) a document permission key on the route (correct data → 1);
(2) the checklist line that shows these words (next step, accessibility, visual quality: in a later case-side row).

Not tested: a real screen reader, and an intended user's unaided walk (D17/D20 stay with the founder); the client route
(not built).
