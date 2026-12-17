# ADOPT-13 journey test (reviewer, 13 Dec 2026)

Head: `ef9bf12faa3bd26d7b90adc3c52b9f0b4043cf72`, on the builder's isolated copy at :4443 (`xr_studio_adopt13`), never :4400. Headless Chromium, driven by scripts that only click, type and read (`channel: chrome`, the project's launch options). Personas: the Sample firm's Owner (user-R) and Case officer (user-O). Widths: 375, 720 (1440 px at 200 % zoom), 1024, 1280 and 1440. No data is written by this screen, so the "data underneath" step is the key check: `/api/platform/me` keys and the server's 403 refusal.

## Journeys
| # | Persona · goal | Steps | Result |
|---|---|---|---|
| J1 main | Owner: "change who is on my team" | My account → side "Settings" → hub → Team | Held. The hub shows six groups and 18 sections. Team opens with the hub's menu beside it (1440) and the trail "Settings › Team". |
| J2 alternate | Owner: move between settings | Team → Offices by the hub's menu, then Back and Forward | Held. Back returns to Team with Team marked, and Back again to the hub. |
| J3 old link | Owner: a bookmark `/platform/team` | Open it by address | Held. Team is marked `aria-current="page"` and the side "Settings" is `"true"`. |
| J4 sub-page | Owner: Timings, New import, All notifications, the Activity log | Open each | Held. The parent section is marked `"true"`. Notifications keeps "My account" (Q4). |
| J5 wrong role | Case officer: open Team by address | `/platform/team` | Held. The server's refusal ("…agent/staff:manage"). The hub's menu has 7 items and no Team. |
| J6 empty-ish | Case officer: the hub | `/platform/settings` | Held. Only Firm, Messages and Help are drawn, with no empty heading. |
| J7 narrow | Owner at 375, 720 and 1024 | Hub, then Team | Held. No column below 1280, no sideways scroll, and the trail's "Settings" leads back to the hub. |
| J8 keyboard | Owner on Team at 1440 | Tab from the top | Held. Side menu, then the crumb "Settings", then the hub's 18 items in order, then the page. Enter opens. Focus ring visible (3 px). |
| J9 tabs | Owner: workspace tabs | Side "Settings" from My account, hub items, Ctrl-click a hub item | Held. The side entry opens a tab. Hub items move that tab. Ctrl-click adds a background tab. |
| J10 recovery | Reload on a section, Back after a Ctrl-click | — | Held. |

## Break-it pass (15 min)
* Address with a trailing slash, and `/platform/teamx`: no hub marking (Node cases, and `hubSectionOf` strips the slash).
* Wrong role by address: refused by the server, as before.
* Landmarks with a screen-reader eye: two `nav` named "Settings" from 1280 px (axe `landmark-unique`), **Important** (review finding 3). The six h2 group labels come before the page's h1 (finding 5).
* Re-ran the re-pointed `check_pf31_multitab_browser.ts`: T7 fails because Reports is already open from T1 (finding 1).

## Score (QUALITY "Journey score")
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | J1-J6 all completed by screens alone |
| Next step obvious | 1 | One "Settings" entry; the hub is grouped; the trail leads back |
| Plain words | 1 | The row's group names; the section labels are unchanged |
| Feedback and state | 1 | The current item is marked in both menus; the refusal is in words |
| Correct data | 1 | The officer's 7 sections equal `visibleSections`; the server answers 403 |
| Error recovery | 1 | Back and Forward, reload, the refusal page keeps the menus |
| Accessibility and screen sizes | ½ | The duplicate "Settings" landmark and the heading order; otherwise keyboard, zoom and widths fine |
| Speed | 1 | Pages about 0.8-1.4 s including the script's waits |
| Visual quality | ½ | Clean cards, but the hub has no one-line description (EXPERIENCE §1) |
| Trust and sources | 1 | No AI and no sourced values on this screen (nothing to mark) |
| **Total** | **9/10** | **Pass** (8 or more, no 0) |

To raise it:
1. Name the hub column's landmark distinctly, and use `<p>` labels in it.
2. Add the hub's intro line.

## Could not test
* A real screen reader.
* An intended user's unaided walk (D17 and D20 stay with the founder).
* `JOURNEY_STRICT=1` LCP and CLS were not measured. My walk logged only 401 console lines from my own expired sessions on the shared copy.
* `/platform/offices/<id>`: the Sample firm has no office id.
