# NF-2 journey test, reviewer, 10 Dec 2026 (head c0b256c31c92422a413dbf3cdce1473b72df61d8)

Scope: the two journeys this test-only PR changes, J-98 (R1.98, a Corporate prospect's contacts) and J-100 (R1.100,
recorded acceptance of our terms). No app code changed, so the screens are the ones on main; the score judges those
screens as the journeys walk them. Isolated copies only (j98 :4478, j100 :4436), never :4400.

## Journeys
1. J-98, Owner: engage Lena's lead as Corporate, open the prospect, Add contact (Omar, HR) in the panel, board lists the
   company, convert, open the worker's case. Result: 12/12 PASS; W2 added through the screen (`added: true`).
2. J-100, a person signing up then the Owner: tick refused then accepted, email link, confirm, sign in not asked again,
   Settings → Terms lists who, which version ("15 Nov 2026"), when; new terms version asks again (428 TERMS_PENDING
   until accepted), then shown. Result: 27/27 PASS.

## Data underneath
Both journeys read the database or API after each step (CORPORATE prospect and primary contact; Omar's role HR; one
acceptance per version with the Owner and the time; the audit line; no firm outbox row). All PASS.

## Score (each 0, ½ or 1)
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | Both journeys exit 0 through the screens. |
| Next step obvious | 1 | Add contact button on the company section; Terms in My account menu. |
| Plain words | 1 | Terms page intro "Who accepted which version of our terms, and when." |
| Feedback and state | 1 | Terms gate on sign-in; possible-match notice in Add contact (code, `company-contacts.tsx:88`). |
| Correct data | 1 | Underneath checks above, all PASS. |
| Error recovery | 1 | Tick refused in words; wrong code 422 makes nothing; 428 until accepted, then 200. |
| Accessibility and screen sizes | ½ | Walked at 1440 px only here; no axe or 400/1024 px run in this check. |
| Speed | ½ | Not measured against STANDARDS §9 in this check. |
| Visual quality | ½ | W4 screenshot: clean table, but "15 Nov 2026" beside "12/10/2026, 3:39:15 PM" in one row (review Pre-existing 3). |
| Trust and sources | 1 | Sample data banner; "Wording Sample. Unconfirmed: no counsel." |

**8.5/10, pass (no 0).** To raise: an axe and 400/1024 px pass on Settings → Terms and the Add contact panel; one date
format for the Accepted column.

## Break it
Not in scope for a test-only fix beyond the `inWords` sweep (2 190 ids; differs from `versionWords` only on impossible
dates or padded ids, failing closed: review Nit 1).

## Could not test
A real screen reader; an intended user's unaided walk (D17/D20 stay with the founder); a headed walk by a person.

Verdict: Approve.
