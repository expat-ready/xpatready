# Journey test: R1.75 part p5a (the Tasks panel on records, Add a task, Edit…), reviewer, 3 Dec 2026

Head `f7d3cbf3b`. The copy was mine alone: `tk7r` on port 4806, its own database (never :4400 or 4805), and I stopped it after.
Persona: a case officer or Owner (Sample firm, user-O), plus the tk7 roles. The review is `review-p5a-r1.md`.

**Score 8.5 / 10. Pass: 8 or more, and no criterion at 0.**

## Journeys (main path first)
1. **Main path. Owner, on a lead: "note that I must call them on the 22nd".**
   * Open the lead, Tab to "Add a task", type a title and "22 Nov 2030", 17:30, High, and give it to the Case Officer.
   * Held: the task is in the panel, focus lands on it, it is in the officer's My Tasks, and the database row is on the
     person with the lead as its context (tk7 TK7-1, plus my keyboard walk).
2. **Alternate. The prospect page lists the person's tasks, and the lead-time one says "On … Lead L-00002".**
   * Held (TK7-2).
3. **Client and case pages.**
   * Held: Add a task works by Enter on the client page, and the case page lists the case's task (TK7-3).
4. **Empty.** The panel says "No open task on this record. Add one for what needs doing next." Held.
5. **Error: bad input.**
   * Held: "31 Feb" is stopped under the date field, with the words "A date such as 22 Nov or 2026-11-22" and focus there.
     A 201-character title is stopped on its field.
   * Partly: "22-11-2030" and "2030/11/22" are refused, although "22/11/2030" is accepted (Nit 2).
6. **Wrong role.**
   * Read-only sees no Add a task and no Edit… (TK7-4).
   * A record that is not theirs to see answers 404, and the panel says "You cannot see this record's tasks" (TK7-5).
7. **Recovery: with no staff sign-in, the case page offers sign-in inline and lists nothing.** Held (TK7-3).
8. **Edit… from /tasks** (across the screen boundary into p4's list).
   * Held: the title saved, the version went 3→4, and focus returned to the row title.
   * Wrong: a save with nothing changed still bumps the version and says "Task changed." (Nit 1).
9. **Data after a duplicate merge** (break pass).
   * Failed: the lead's panel went from 1 task to 0. The task itself is still readable and still linked to that lead
     (Important 1).

## Automated replay
* tk7: 8/8 passed. tk6: 19/19 passed on the same copy.
* My Playwright walk at 1024 px and 512 px (200 % zoom):
  * no sideways scroll;
  * axe tags A/AA (WCAG 2.2): 0 serious or critical with the dialog open;
  * no console or page errors;
  * panel drawn in about 490 ms.
* Not run with `JOURNEY_STRICT=1` LCP/CLS: the page loads were well under budget, but I did not record LCP.

## Data underneath
* Add a task makes one row (the Idempotency-Key is kept per open dialog), with host, context, priority and zone as typed (TK7-1 reads SQL).
* Edit writes the version and an audit line, including for a save that changed nothing (Nit 1).
* GET on keeps `firmScope`, and each row passes `canRead`. Another firm's client answers 404.

## Score
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | Journeys 1-3 and 8 |
| Next step obvious | 1 | "Add a task" in the header; the empty state teaches |
| Plain words | 1 | "What needs doing", "No one yet (Unassigned)", "Toronto time; none: end of the day" |
| Feedback and state | ½ | "Task changed." after a save that changed nothing (Nit 1) |
| Correct data | ½ | A merge hides the record's tasks (Important 1) |
| Error recovery | 1 | Field errors with focus; Try again on a failed load; sign-in inline |
| Accessibility and screen sizes | 1 | Keyboard path; axe 0; 1024 px and 200 % with no sideways scroll |
| Speed | 1 | Panel in about 0.5 s |
| Visual quality | 1 | Screenshots of the dialog and panel: team controls, one filled button |
| Trust and sources | 1 | Zone named on the form and in the footer; no AI |

## Fixes that raise the low criteria (most valuable first)
1. List the record's tasks across the merge chain (Important 1).
2. Send only the fields that changed, or say "Nothing changed" (Nit 1).
3. Add the date picker next to the typed date field (Important 2). The score does not count this one.

## Could not test
A real screen reader. An intended user's unaided walk (D17 and D20 stay with the founder). A merge done through the duplicate
review screen: I simulated it in SQL with the merge service's own row moves.
