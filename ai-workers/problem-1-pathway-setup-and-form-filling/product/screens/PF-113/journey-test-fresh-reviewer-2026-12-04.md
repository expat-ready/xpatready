# Journey test: PF-113 part 2 (R1.113, maintenance mode screens), fresh reviewer, 4 Dec 2026

Head `2cba2fe0ff5e097fb5972f17030ba943428ba407`. My own isolated copies: `pf113r` :4468 (with `PLATFORM_IDENTITY=local PLATFORM_SYSTEM_IDENTITY=local`) and `s01r` :4469; never :4400; live AI off, no model calls, US$0. Chromium via Playwright, headless (no visible-browser pane in this cloud copy). The builder's `check_pf113_maintenance_browser.ts` re-ran here **31/31**, `check_pf113_maintenance_web.ts` **13/13**, part 1's `check_pf113_maintenance.ts` **40/40**, and `check_screen01_browser.cjs` **116/116**. My probe scripts sit in the session scratchpad and are not committed.

## Journeys
1. **Platform Owner turns maintenance on** (main path): the dialog with both messages, the UTC equivalent of the end and a preview; a 500 on the first save gives one line with Retry and changes nothing; Retry turns it on; the band shows on Firms, Support and Maintenance (suite B1). **Held.**
2. **Errors on the dialog**: no French message and a past end mark both fields and focus the first; same values give "Nothing changed…"; a second owner's change meanwhile gives "Changed by Second Owner (Sample)…" and sends nothing (B1). **Held.**
3. **Support staff (no key)**: the band without "Open Maintenance", no menu entry, the page refused in words (B2). **Held.**
4. **Firm user mid-typing** meets the maintenance page: both messages, the end in both languages, focus on the heading; a Send that met it stored nothing; after Turn off (end 2 h ahead) the page left by itself in 29.1 s, the text kept, no toast, focus back in the message box, "ExpatReady is back." said, and Send again stored once (B3). **Held.**
5. **Recovery**: a probe that meets a plain 503 keeps checking (back in 29.6 s); a probe that hangs gives up at 10 s and checks again (back in 39.6 s) (B5). **Held.**
6. **Back to our console** from the firm page lifts it there; Forward to the firm address shows it again (B5 Copilot case). **Held.** Variant (my probe): maintenance turned off while on the console address, then Forward: the old page shows for **23.5 s** before it checks and leaves. Within BR-5's "about 30 seconds"; review Nit 2.
7. **Live regions while off** (my probe): no gate region on `/home`, `/` or `/system/firms`; after a return the region appears empty, gets its words about 10 ms (one frame) later, and leaves at 7.0 s. Review Nit 1.
8. **Keyboard Retry** (my probe): Enter on Retry; the save fails again; focus sits on the dialog container, not on Retry or the error line. Review Nit 3.

## Data underneath
One history line per change, names joined, no `staff:` text on screen (B1). The Retry case posts exactly twice and the state is on once (B1, `posts: 2`). A Send that met maintenance stored nothing; Send again stored once (B3, SQL count 1). The indicator answers `{on, estimatedEnd, known}` only (part 1 suite).

## Break-it (short)
History Back/Forward across the console boundary (journey 6 variant: Nit). Retry pressed twice in a row: one send at a time (`busy` guard). Live-region count on three pages while off: none from the gate. 200 % zoom (720 × 450) with the dialog open and a 480-character word: no sideways scroll (B4).

## Score
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | journeys 1, 4 |
| Next step obvious | 1 | one primary action per state; Retry; Check now |
| Plain words | 1 | concept §5 words; French marked Sample |
| Feedback and state | 1 | band, status line, field errors, "Checking…"; the 23.5 s stale page stays inside the 30 s promise |
| Correct data | 1 | one history line per change; nothing sent twice |
| Error recovery | 1 | plain 503, hung check, 500 on save with Retry (journeys 1, 5) |
| Accessibility and screen sizes | ½ | axe 0 at 375/1024/1440 and 200 % zoom, keyboard walks; the "back" region is one frame old when it speaks, and Retry drops focus to the dialog (Nits 1, 3) |
| Speed | 1 | return in 29.1 s against 35 s; the band reads the cache |
| Visual quality | 1 | team look; the ExpatReady mark is on the firm page |
| Trust and sources | 1 | who, when, why on every change; Sample labelled; no AI |
| **Total** | **9.5/10** | pass |

To raise it: give the "back" words a short delay or the toast region's existing polite live region, and keep Retry (or move focus to it) after a failed send.

**Verdict: pass (9.5/10).** No Important; the review approves.

Not tested: a real screen reader, an intended user's unaided walk (D17, D20: the founder's), a visible-browser walk (headless only here).
