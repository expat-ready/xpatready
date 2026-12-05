# CS-NT1n journey test (reviewer role, 30 Nov 2026)

Commit `890ebc44afb3fb1cdeabb29d317722bd0d183963` · isolated copy :4461 (`xr_studio_csnt1n`, local sign-in, sample seed) · never :4400.
Scripts: builder's `tests/check_csnt1n_person_note_browser.ts` (re-run 33/33), plus my own walk (scratchpad `walk/walk.cjs`, not committed).

## Journeys
1. **Main path.** The Owner, as representative, wants to record "prefers email" on a person: opens the client, types, clicks Add note → the note shows with who and when, and is at the top of the Timeline without a reload. Held (PN1).
2. **Alternate: keyboard.** Tab to the box, type, Ctrl+Enter; Pin by keyboard → pinned first. Held at 1024 and 1440 (PN6). In my Tab walk, Pin is reached in four Tabs.
3. **Error: empty or too long.** "Write the note first."; past 5,000 the screen says "Keep the note to 5,000 characters (5,001 now)" and Add note is off; the API also answers 400. Held (PN2 and my walk).
4. **Edit keeps the old version.** History shows "Written" and "Words changed"; the database keeps 2 rows. Held (PN3).
5. **Wrong role.** The Case Officer sees no Edit on the Owner's note (the API answers 403); an Admin can edit; a Case Manager writes but cannot edit others' notes. Held.
6. **Other firm.** Firm B gets "No such client"; read and add both answer 404. Held (PN5).
7. **Recovery.** A double click on Add note stores one note. A reload drops a half-written draft, as the case panel does.
8. **Across the boundary: the client.** The Owner ticks "For the client" on a person note, so the client should see it. **Failed.** The note is stored as `CLIENT_VISIBLE` (201), but the client's case read returns `notes: []`. A `CLIENT_VISIBLE` note on the case is returned. The tooltip "The client sees this note on their page." is untrue for a person (review finding 1).

## Break-it pass
French, Japanese and Arabic text displays correctly (`dir="auto"`, `<bdi>`) · a 5,000-character note wraps with no sideways scroll · 200 % zoom at 1024 (512 css px): no sideways scroll, controls wrap (`walk/zoom200-512.png`) · no console or page errors.

## Data underneath
Each note is stored once on `case_client_id` with author `staff:<id>` and `INTERNAL` by default. An edit is a new row on the same `note_key`. Firm B writes nothing.

## Score
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | PN1, journey 1 |
| Next step obvious | 1 | one primary button, "shows on the Timeline below" |
| Plain words | ½ | "The client sees this note on their page" is untrue for a person (case-notes.tsx:157) |
| Feedback and state | 1 | Edited, Pinned, History, Timeline refreshes |
| Correct data | 1 | one row per add, versions kept, roles enforced on the server |
| Error recovery | 1 | refusals in words; double click is safe |
| Accessibility and screen sizes | 1 | axe clean at 1024 and 1440, keyboard, 200 % zoom |
| Speed | 1 | first view 446 ms |
| Visual quality | 1 | calm and uses the team's pieces (shots `keyboard-1024/1440`) |
| Trust and sources | ½ | the visibility promise does not hold (journey 8) |

**9/10, pass (8 or more, no 0).** To raise it: make the visibility words true on a person page (review finding 1).

Not tested: a real screen reader; an intended user's unaided walk (D17/D20, founder); qa's S4 check (#4345 not merged).
