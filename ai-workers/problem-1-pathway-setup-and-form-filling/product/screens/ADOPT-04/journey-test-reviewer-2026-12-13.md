# ADOPT-04 journey test: reviewer, 13 Dec (PR #6866, head 10cd2f40ed)

Copy: isolated `rev_adopt04` on :4446 (the screens range; never :4400), `AI_LIVE=off PLATFORM_IDENTITY=local`, a fresh database per run, stopped at the end. Browser: Playwright Chromium (headless; scripted like a person: real clicks on real links). US$0.

## Journeys (from the row: there is no concept for a build row)
1. **Client (portal), main path:** open `/portal/sample-firm/sign-in` on a phone (375), a laptop (1024) and a desktop (1440). Expect: the page draws fast and downloads no staff code.
2. **Public visitor:** open `/pricing` and `/coverage` at the three widths. Expect: the page draws, no staff code, keyboard works.
3. **Staff, main path:** signed in as the Owner, open `/home`, then click "Leads" in the menu. Expect: a short wait, the menu stays, then Leads.
4. **Staff, slow network (alternate):** the same click with the Leads chunk held back for 400 ms. Expect: a loading state inside the frame.
5. **Staff, error (network fails or a deploy happened):** the Leads chunk request fails. Expect: a clear message, a way to recover, and the other menus still usable.
6. **Recovery:** after 5, the network is back; go home and come back. Expect: Leads draws.
7. **Keyboard only:** Tab from the top of each page in 1 to 3. Expect: focus moves into the page.

## What happened
| # | Result | Evidence |
|---|---|---|
| 1 | Held. The page draws at all three widths and fetches no staff chunk: the portal's first load is 716.1 kB (gzip 223.0 kB) against 3,812.6 kB before | builder's walk re-run on my copy, 55/55; `check_adopt04_chunks.ts` sizes |
| 2 | Held. Pricing and coverage draw; coverage fetches 4 scripts (entry, its page, two small links) | walk output |
| 3 | Held, with a flash. Leads drew; on first visit the frame (header, menus, open items) disappears for as long as the chunk loads | probe: header 1→0, nav 11→0 |
| 4 | Partly. The skeleton (`role=status`, "Loading the page") showed, but on a bare page with no frame (only the Sample ribbon) | `/tmp/claude-0/s/076557990332/scratchpad/rv-held-nav.png`; review finding 2 |
| 5 | Partly. The app-wide "This page could not be shown" appears with Reload and "Go to your home", but without the staff frame. After a deploy (old chunk names answer 404 on purpose) this happens on every open tab | probe: `[data-error-page]` 1, header 0; review finding 3 |
| 6 | Held, through a full page load ("Go to your home" is a plain link). In-app navigation alone would keep failing (React caches the rejected `lazy`) | probe |
| 7 | Held. Tab focuses a link first on every page; axe 0 serious or critical at 375/1024/1440 and on the skeleton | walk |

Data underneath: the row changes no API, data or audit path. `check_pf4ps_portal_home_browser.ts` 52/52, `check_bk3_frame_browser.cjs` 431/431, `check_adopt03_error_boundary_browser.ts` 88/88 and `check_pf1_module_routes.ts` 28/28 still pass on fresh copies. `check_pf30s_find_box_browser.ts` is 95/98 here and the same 95/98 on origin/main (pre-existing, review P1).

Break-it pass (15 min): eager staff page mutations (one passes the chunk check: review finding 1), a held chunk, an aborted chunk, back and forward after a failure. Not tried, because it is not in this row: two tabs saving, hostile files.

## Score (QUALITY.md "Journey score")
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | every page in journeys 1 to 3 draws |
| Next step obvious | 1 | the menus and pages are unchanged once loaded |
| Plain words | 1 | "Loading the page"; the error page's words are unchanged |
| Feedback and state | ½ | the skeleton shows, but the frame is lost while it does (4) |
| Correct data | 1 | no data path changed; the data checks pass |
| Error recovery | ½ | a failed chunk shows a frameless error page; only a reload recovers (5, 6) |
| Accessibility and screen sizes | 1 | axe 0 serious or critical, Tab, 375/1024/1440 |
| Speed | 1 | portal first load −81 % raw |
| Visual quality | ½ | the frame flashes away on first visits (3) |
| Trust and sources | 1 | the Sample ribbon stays on every state, the skeleton included |
| **Total** | **8.5 / 10** | **Pass** (8 or more, no 0) |

Fixes that would raise the low scores, most valuable first: (a) one mounted `Suspense` above the routes plus `startTransition` navigation, so the frame stays during loads (feedback, visual); (b) reload once on `vite:preloadError`, so a stale chunk recovers without the error page (recovery).

Not tested: a real screen reader, real CloudFront latency, and an intended user's unaided walk (D17 and D20 stay with the founder). `JOURNEY_STRICT=1` was not applied, because the walk is not committed (review finding 4).

## Round 2 (head `d373246f53`, 13 Dec, isolated copy on :4482)
Walked again with `check_adopt04_split_browser.ts` (59/59) and `check_pf31_multitab_browser.ts` (76/76), plus a probe from the Sales area's Pipeline → Leads with the chunk held. Changes from round 1: **Feedback and state 1** (the skeleton sits inside the staff frame, and the header stays) · **Error recovery 1** (a 404 chunk reloads once and the page draws; a chunk that never loads shows the tab's error page after one reload) · **Visual quality ½** (from inside an area, the menu flips to the Work menu and back while a chunk loads: review R2-1). **Total 9.5 / 10, Pass.**
