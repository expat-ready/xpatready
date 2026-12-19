# Journey test (reviewer role): UI-3b, Leads, Prospects and Bookings in the one staff shell (PR #7826)

Head `a347b25a6729ff8066686856267e5cb94b5a4cff`, 18 Dec 2026. My own isolated copy `rev_ui3b` on :4465 (never :4400), live AI off, US$0; stopped after use.
Walked with headless Playwright scripts in my scratchpad, driving the UI only (click, type, read). The one exception: I added two Sample members (Read-only, and Billing and finance only) and a Sample terms version, in my own isolated database only.
This is the one journey score for this check.

## Journeys (main path first)
| # | Persona · goal | Steps | Expected | Result |
|---|---|---|---|---|
| J1 | Owner: "take in a new enquiry and see it in Leads" | sign in on Leads → Add a lead ×4 → All open → open a lead → Back | each lead saved once; the lead page in the same shell; Back keeps the view | Held. Each save took 200–410 ms and opened the lead ("Sales › Leads › Lead"); 4 rows; Back returned to `?view=all`. In the database: L-00001…4, once each, owned by the Owner, `lead.created` audit lines |
| J2 | Owner: "from Leads, check a case" | Leads → staff menu Cases | the cases list, the firm still named | Held (also L5 in the builder's check) |
| J3 | Owner, signed out, opens a Prospects link | `/front-office/pipeline` → sign in | the sign-in card, then Pipeline | Held: the card, logo `/home`, place line "Sales › Pipeline"; it lands on Pipeline |
| J4 | Two people, one tab | the Owner signs out on Leads → the Case Officer signs in | the front door, then the Officer's Home; no rows from the Owner | Held: `/` then `/home` with "Jordan Reyes"; 0 rows left. FO-4 break S2 47/47 |
| J5 | Owner, new terms published | sign in on Leads | the gate replaces the page; accept → Leads | Held. The page, the Sales menu and the find box were hidden; "I accept" brought Leads back |
| J6 | Narrower roles (Case Officer, Billing, Read-only) | Leads, Pipeline, Bookings, People to merge, Message many, Sales settings at 1440 and 390 | every page opens and says what the role may not do; the menu shows only what is theirs | Held. Retainer templates' refusal has no heading (pre-existing) |
| J7 | Owner on a 1024 px laptop, and at 768 (a 1536 px laptop at 200 % zoom) | Leads with rows, Web form | the page readable, no sideways scroll | **Failed at 768**: page 240 px, the table scrolls 159 px sideways, names split mid-word; at 1024 the page is 496 px and each row is 4–5 lines |
| J8 | Phone 390 | Leads, Pipeline, Bookings | staff rows, the firm named, no sideways scroll | Held. Booking types and Timings have no entry on a phone (pre-existing) |
| J9 | Keyboard only | Tab from the top of Leads to a lead row | a sensible order, focus visible | Held: header, menu, place line, Sales menu, actions, rows |

## Break-it pass (15 minutes)
* **Wrong role by URL:** Billing and Read-only open `/front-office/settings/assignment` and `/retainer-templates`. Each page refuses in words; nothing is offered.
* **Duplicate:** adding the same person again opens the duplicate hint before saving (BR-5); no second lead.
* **Reload and Back from a lead:** the view is kept.
* **Two people in one tab:** J4.
* I tried no hostile file or non-English text (there is no upload or new field in this diff).

## Score (each 0, ½ or 1)
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | J1–J6, J8 |
| Next step obvious | 1 | Cases and Home one click from Leads; the Sales menu beside the page |
| Plain words | ½ | menu "Prospects" opens a page titled "Pipeline" (pre-existing) |
| Feedback and state | 1 | terms gate, current entries, sign-out |
| Correct data | 1 | 4 leads, once each, audit lines |
| Error recovery | 1 | sign-in, deep link, signed out, Back |
| Accessibility and screen sizes | ½ | axe 0 serious at 1440 and 390; keyboard fine; **768–1279 three columns** (J7) |
| Speed | 1 | saves 200–410 ms; pages settle under 1 s |
| Visual quality | ½ | three columns below 1280; Bookings' menu in its older look |
| Trust and sources | 1 | the Sample ribbon on every page; the firm and the person named |
| **Total** | **8.5 / 10** | pass line 8 with no 0: met |

**Fixes that raise the low scores, most valuable first:** (1) put the area menu beside the page only from 1280 px and above the page below that (review Important 1); (2) make "Prospects" and "Pipeline" the same word; (3) give Bookings' menu the hub's look and a phone row.

**Verdict:** pass (8.5). The review's Important 1 still blocks Approve (see `review-ui-3b.md`).
**Could not test:** a real screen reader; an intended user's unaided walk (D17 and D20 stay with the founder); dark theme.
