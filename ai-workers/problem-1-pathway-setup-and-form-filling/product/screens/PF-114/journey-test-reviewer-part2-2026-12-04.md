# PF-114 part 2 (R1.114, platform banner): journey test, reviewer role, 4 Dec 2026

Head 117583ecaaf0e6c16ff59af37e98bb524e43f3c3. Copy :4471 (db xr_studio_pf114b; built before 117583e, which only moves the UTC hint line). Headless Playwright only: no visible browser pane in this cloud copy. This is the one journey score for this check.

## Journeys (main path first)
1. **Platform Owner, "tell every firm about Saturday's outage":** console › Banner › Publish a banner → English and French messages, an end time, Advanced → Warning → Publish → it shows under "Showing now". *Held:* B1 (counter 77 / 300, end shown in UTC, Warning preview).
2. **Firm staff, "see it wherever I work":** `/home`, `/front-office/leads`, `/cases`: both messages, ▲ and "Warning:", French in `lang="fr"`, a web address as text. *Held:* B1. Shots: `firm-home-1440.png`, `firm-leads-1440.png`.
3. **Firm staff, "put it away":** Dismiss by keyboard → focus goes to `<main>` → still gone after a reload and in a second browser; a colleague and another firm still see it. *Held:* B2.
4. **Error: an overlapping second banner.** The words appear on both window fields, and "Show it" moves focus to the banner in the way; nothing is saved. *Held:* B3.
5. **Conflict: two Owners edit at once.** Stale words appear, and the dialog reloads with the other Owner's text. *Held:* B3.
6. **Owner, "End now", then the step across to the firm side.** The card goes to History. *Not held:* the firm user's next in-app page (`/home` → `/tasks`; `/cases` → `/clients`) still shows the ended banner. My probe saw only one `GET /api/platform/banner`, at the first page. The End now dialog promised "at once on a page they open next" (review Important 1).
7. **Owner extends the end while a firm page is open.** The bar stays past the old end. *Held* (B4), but the step would also pass with no re-read (review Important 2).
8. **Wrong role: Support member.** No Banner menu entry, the no-key words at `/system/banner`, no Publish. *Held:* B5.
9. **Sizes and keyboard.** axe is clean at 1024 and 1440 on the page, the dialog and the bar; Dismiss is 44 px at 375; 200 % zoom has no sideways scroll; Enter or Escape on Publish returns focus. *Held* on 2 clean runs. It failed once during a run with another agent's script on the same copy, so I count that as interference.

## Data underneath
* The overlap leaves no scheduled row (B3 reads `GET /system/banners`).
* The dismissal is per person on the server: a second context shows nothing, while user-T and user-S still see the banner.
* The stale edit did not overwrite the other Owner's text.

## Break (15 min, shortened: another agent's break pass was running on the same copy)
| Severity | Finding |
|---|---|
| Major | An ended banner lingers on the next page, up to 60 s on PF-6 and Sales pages and up to 5 min within Cases and Clients (review Important 1). |
| Minor | History messages show their full text only on mouse hover. Their tab stops show nothing (review Nit 1). |
| Minor | On Sales the bar sits outside the content padding (review Nit 2). |

Also tried, all fine:
* A message of only Hangul fillers or blank braille is refused with a 422 (c8bedc5; checked in its test).
* A web address stays text.
* A 300-character message with emoji is counted as the server counts it.

## Score (each 0, ½ or 1)
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | Journeys 1-5 and 8 complete. |
| Next step obvious | 1 | One primary button. Edit, End now and Cancel it are on each card. |
| Plain words | 1 | Each refusal has its own sentence; no ids. |
| Feedback and state | 1 | Live preview, counters, a "Banner published." status line, stale reload. |
| Correct data | 1 | Overlap not saved; dismissal held on the server per person. |
| Error recovery | 1 | Each code has its own words and action; Retry only for a network error or 5xx (W2). |
| Accessibility and sizes | ½ | axe is clean, and 375, zoom and focus after Dismiss all work. History focus shows nothing, and End now's keyboard path is untested. |
| Speed | ½ | Quick in use, but LCP and CLS were not measured under JOURNEY_STRICT. |
| Visual quality | 1 | Calm cards in team tokens (`console-1440.png`). Small misalignment on Sales. |
| Trust and sources | ½ | Who published and ended each banner is shown. The lists show UTC only (BR-2). The End now promise is not kept on the next page. |

**8.5 / 10, no criterion at 0: pass.**

Fixes that would raise the low criteria, most valuable first:
1. Re-read the banner on each page mount and route change, or change the End now copy (trust).
2. Show local time beside UTC on the lists (trust).
3. Full text on focus in History, and a keyboard step for End now (accessibility).
4. A JOURNEY_STRICT run (speed).

## Could not test
* A visible-browser walk (headless only).
* A real screen reader.
* An intended user's unaided walk (D17 and D20 stay with the founder).
* The team's banner screen (`code/` is not in this copy).

## Round 2 addendum (head da5f5b3ad6da6d5cf9fdadcb311c17342075d8ca, copy :4474, db xr_studio_pf114d)
I re-walked the changed paths headless (Playwright).
* End now, then an in-app link: no bar on `/tasks` (from `/home`) or on `/clients` (from `/cases`). The ended bar flashes for about 50 ms before its read returns (review round 2 Nit 1).
* Local time in America/Toronto: "4 Dec, 12:21 UTC → 4 Dec, 13:21 UTC (4 Dec, 07:21 GMT-5 → 4 Dec, 08:21 GMT-5)". History shows its local line under the UTC one.
* History shows the full text of each message, with no empty tab stops.
* End now works by keyboard (browser check, 24/24).

| Criterion | Round 1 | Round 2 | Why |
|---|---|---|---|
| Accessibility and sizes | ½ | 1 | History is fixed and End now's keyboard path is tested. |
| Trust and sources | ½ | 1 | Local time is beside UTC, and End now is kept on the next page. |
| Speed | ½ | ½ | There was still no JOURNEY_STRICT run. |

**9.5 / 10, no criterion at 0: pass.**
