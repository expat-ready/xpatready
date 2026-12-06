# Journey test, reviewer: FO-3s4 + FO-3s5 (My account › Calendar), 6 Dec 2026

Commit `84bd819609f6bc141c8052b64773d9d8ca594887`. Isolated copy `fr` on :4436, `PLATFORM_IDENTITY=local`, live AI off, stopped afterwards; never :4400. Calendar: CalendarPort's fake through the copy's stand-in provider pages. All data is Sample.

## Journeys
| # | Persona and goal | Steps | Result |
|---|---|---|---|
| J1 | Host (main path): "stop the booking page offering times I am busy" | Sign in, My account › Calendar, Connect Google, Allow, tick Family, Save, add a busy time on the test calendar | Connected; main calendar pre-ticked and pre-chosen; the public slot disappears (`j_43` C1) |
| J2 | Host: the booking appears in my calendar | A public booking at a free time | Written as "<type> — <booker>", no phone or email (`j_43` C2) |
| J3 | Host: stop the connection | Disconnect, confirm ("Disconnect Google?", "Your slots will use your Expat Ready hours.") | Not connected; tokens deleted; the slot comes back; the next booking is not written (`j_43` C3) |
| J4 | Host, alternate | Untick every calendar, "Do not add my bookings", Save | `{}` stored, toast "Your calendar choices were saved." (my walk) |
| J5 | Host, error | Cancel on the sign-in page | "Not connected: the sign-in was not finished. Nothing was stored." (check_fo3s5 J-C3) |
| J6 | Host, recovery | The provider refuses the connection, reload | "Needs reconnecting" with Reconnect; Reconnect brings it back with the choices kept (my walk, check_fo3s5 J-C4) |
| J7 | Wrong person | Owner and another firm's staff call DELETE / name the host | Each reaches only their own connection; a path naming the host gives 404; a body naming one gives 422 (check_fo3s5 W) |
| J8 | Recovery | Double-click Connect; replay a used consent link | One row; the replay says "did not work" and stores nothing (my walk) |
| J9 | Screen sizes | 200 % zoom at 1024 px, 1024, 400, 375, 1440 px | No sideways scroll; axe WCAG 2.2 A/AA clean on every state and on the dialog |
| J10 | Cross-screen | The calendar-disconnected home item | Opens `/account/calendar` (labeller); the email names the same page (check_fo3s4 (3)) |

## Data underneath
* Each connect, choice change and disconnect writes one audit line with ids only (no token, no calendar name).
* `fo_calendar_connection` has one row per person. The token is sealed (`fake1.v1.…`).
* Roles are enforced on the server (J7).

## Break-it
* Probe (a scratch check, deleted): a sync job that read the connection before "Add my bookings to" changed leaves the booking in two calendars (`primary:fake-event-41`, `family:fake-event-42`). Major: review-fresh I1.
* Reasoned from the code, not run: a health check that starts before a reconnect and finishes after it sets the fresh connection back to FAILED (review-fresh I3).
* The sign-in cookie key is made in each process, so on 2 production tasks most sign-ins fail once Google is bound (review-fresh I2).
* Back, then a second Allow: the banner says "Not connected" above a Connected section (earlier m2, accepted). Minor.

## Score (each 0, ½ or 1)
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | J1 to J3 end to end in the browser |
| Next step obvious | 1 | One primary action per state (Connect / Save / Reconnect) |
| Plain words | 1 | The concept's §5 words; "Only the times are read, never what the event is." |
| Feedback and state | ½ | Toasts, banners and status pills are present. But m2's contradictory banner, and I3 can show "Needs reconnecting" right after a reconnect |
| Correct data | ½ | Rows and audit lines are exact; I1 leaves an orphan event in the old calendar |
| Error recovery | 1 | Cancel stores nothing; Reconnect keeps the choices; replay is refused |
| Accessibility and screen sizes | 1 | Axe clean; keyboard path (check_fo3s5 K1, D1); 200 % zoom, 375 to 1440 px |
| Speed | 1 | Page load 166 ms; Allow to banner well under 1 s |
| Visual quality | 1 | Team components (Notice, Pill, Field, Dialog with no empty band) |
| Trust and sources | 1 | No AI; the page says what is read; "(main)" and "read only" are shown |

**9 / 10: pass** (8 or more, and no 0). To raise it: fix I1 (correct data), then I3 and m2 (feedback).

Not tested: a real screen reader, an intended user's unaided walk (D17, D20 stay with the founder), and Google itself (FO-3s2).
