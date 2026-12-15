# CP1-PORTAL-SWITCH-UI: journey test, reviewer, 14 Dec 2026

Commit `68e92ddaa27ba89392af694de8b05259715abb7c`. Isolated copy `revswui` on :4443 (AI_LIVE=off, PLATFORM_IDENTITY=local), fresh database, stopped after the walk. Walked headless with Playwright (no visible browser pane in this cloud session), using only what a person sees: clicks, Tab, Enter and Space, plus on-screen text. I read the API and the audit table only after each journey. Screenshots (git-ignored, scratchpad): `j1-closed-1440.png`, `j1-open-1440.png`, `j5-zoom200-1024.png`, `j6-advanced-1440.png`. The builder's 25 scripted steps also ran green on this copy (see review.md).

## Journeys (persona · goal · result)
| # | Persona and goal | Steps | Result |
|---|---|---|---|
| J1 | Representative (Owner): "let Client A see this case in their portal" | open the case, look for it, open Details by keyboard (Enter), reach the switch | Held, with a wrong turn: nothing on the first screen says "Client portal". The fold's label is "Details · IDs, client, team, questions". After opening it, the switch is last, Off, "Follows the firm's default (off)." |
| J2 | Same, impatient: double click | double click the switch | 1 PUT, state On, 1 `platform.portal.switched_on` audit line |
| J3 | Same, recovery: reload | reload the page | Details stays open; On; "Set on this case. The firm's default for new cases is off." |
| J4 | Two staff tabs on one case | tab B loaded (On), tab A turns Off, tab B then clicks | B sends `on:false` (an explicit value, not a toggle), shows Off, stored Off: what B meant |
| J5 | Owner at 1024 px, 200 % zoom (512 CSS px) | open Details, scroll to the switch | wraps cleanly, no sideways scroll |
| J6 | Owner: "new cases should open with the portal on" | Settings › Firm group › Advanced by the menu, find "Client portal for new cases" | Held. Its words are clear. The page header still says "Two switches for your whole firm" above three |
| J7 | Case Officer (wrong role) | case page, Settings › Advanced | no switch and no default section; PUTs 403 (builder U2, U4, rerun) |
| J8 | Another firm's Owner, by URL | open the case address | "This case could not be opened · No such case."; routes 404 (U3, rerun) |
| J9 | Refused change, as the Owner | server answers 403 or 404 | the server's words at the switch, role alert (U3, rerun) |
| J10 | Across the boundary: Client A | the client's portal Home, before and after J1 | 0 to-dos, then 5 (U1, rerun) |

## Data underneath
The case's switch was saved once, with one audit line per change. Exactly one value changed. The old case was pinned Off when the default changed (`setOnCase: true`). The new case follows the default (`setOnCase: false`). Roles are enforced on the server (403 and 404 above). The only 4xx in my walk: `GET /api/demo/status` 403 (demo chrome; not this PR).

## Break it
Double click, two tabs, reload, wrong role by URL and another firm by URL all held. Hostile text and file uploads do not apply (there is no input field). No Blocker or Major. Minor: the switch is hard to find (J1) and the Advanced header is wrong (J6); both are review.md Nits 3 and 4.

## Score
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | J1, J6, J10 |
| Next step obvious | ½ | J1: the switch is in a closed fold whose label does not name it |
| Plain words | ½ | clear state words; "Two switches" header is wrong (J6) |
| Feedback and state | 1 | toast, On/Off in words, server words in a role alert |
| Correct data | 1 | J2 (one PUT, one audit line), J4, U4 |
| Error recovery | 1 | J3, J4, J9 |
| Accessibility and screen sizes | 1 | axe clean at 400/1024/1440 (6 runs); keyboard Tab+Space; J5 |
| Speed | ½ | each flip settled inside the 1.5 s wait; not timed against §9 |
| Visual quality | 1 | matches the firm switches (j6) |
| Trust and sources | 1 | says whether the value is set on the case or follows the default; Sample data banner; no AI |
| **Total** | **8.5 / 10** | **Pass** (8 or more, no 0) |

To raise it: (1) name the portal in the Details label, or show the switch without opening the fold (next step obvious); (2) correct the Advanced header (plain words); (3) time a flip against the `STANDARDS.md` §9 budget (speed).

## Not tested
A real screen reader; a visible-browser walk by a person; an intended user's unaided walk (D17/D20 stay with the founder).
