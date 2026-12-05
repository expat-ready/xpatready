# PF-26s journey test (reviewer, 5 Dec 2026): "More › Export personal data" (R1.34, one person's data export)

Head `4b7c4e663e8b5cf833eb6f0b083b144e596aa461`, isolated copy pf26srev on :4502 (live AI off, sample seed, US$0), stopped after.
Headless Chromium through the project's launch options; walks driven only through what a person sees (click, Tab, type).

## Journeys
1. **Main (Owner + Case Manager, user-R):** "A person asked for their data; I export it from their lead." Lead with a
   possible match › Tab to "More" (13 Tabs) › Space › Enter on "Export personal data" › focus lands in Why › type
   "Sample: the person asked for their data — données" › Enter twice › "Preparing export…" › Esc › focus back on "More" ›
   line turns to "Download (expires Dec 12, 2026, 2:02 a.m.)" in ~4.8 s › click saves `person-data-<day>.json`.
   Held at 1440 px and at 200 % zoom (512 css px): no sideways scroll, no console error.
2. **Alternate, prospect page:** same "More" and dialog (builder's T2; seen in its run).
3. **Not available yet (stubbed 503 NOT_AVAILABLE_YET):** API words, Close only, no Why (screenshot dialog-1024).
4. **Error, empty / blank Why:** "This is required." on the field, nothing sent (builder T1, passed in my runs).
5. **Error, API refusal:** field message on the field; 503 NOT_STARTED → "Export failed" + Try again (T1).
6. **States from data:** QUEUED, stale QUEUED (> 30 min → Export failed), FAILED, EXPIRED + Request again, READY with no
   stored file → "Could not download…", 410 → expired (T3, seeded rows).
7. **Wrong role:** Case Officer (no `agent/data-export:request`, the API's 403): no "More", no line (T4).
8. **Recovery:** double Enter on Send → one row; reload shows the latest export on the line; "Try again" / "Request again".
9. **Across the boundary:** the possible-match note says "That record is exported from its own lead." (no link; §8.11).

## Data underneath
One `platform_person_export` row per Send (double Enter did not duplicate), reason stored trimmed and exactly as typed,
audit `requested, ready, downloaded` for the person (T6 SQL); another user's READY export not listed (T3).

## Automated replay
`check_pf26s_export_browser.ts` run 3 times: **55/56 each time**, the one fail is T2's focus check (review.md Finding 1:
the assertion reads focus one tick before Radix returns it; the app's focus return verified correct by sampling every
30 ms). axe WCAG 2.2 A/AA 0 serious with menu, dialog and line at 375/1024/1440.

## Break it
Double Send: safe (pending guard + server). Non-English and dash in Why: accepted, stored as typed. Wrong role by URL:
the API refuses (403) and the page shows nothing. Sign-out/sign-in in one tab: `["fo"]` queries are removed on session
change (`platform/session.ts:36`), so the kept `allowed` answer does not leak to the next user.
Minor: the "sent" dialog does not follow a failure while open; a download error stays after a new request (review Nits 2-3).

## Score
| Criterion | Score | Evidence |
|---|---|---|
| task completed | 1 | journey 1, real file saved |
| next step obvious | 1 | line under the header carries the result; Try again / Request again |
| plain words | 1 | API's own words; sentence on logging |
| feedback and state | ½ | `role=status` line; dialog keeps "Preparing" if it fails while open (Nit 2) |
| correct data | 1 | one row, trimmed reason, three audit lines |
| error recovery | 1 | NOT_STARTED, stale, 410, FILE_MISMATCH each lead somewhere |
| accessibility and screen sizes | 1 | keyboard-only walk, 200 % zoom, axe clean, focus returns |
| speed | 1 | "More" in 200-400 ms; ready in one poll |
| visual quality | ½ | Download link's left padding misaligns it under the heading (ready-zoom200) |
| trust and sources | 1 | no AI; Sample hint; logged |

**9/10, pass** (no criterion at 0). Raise: fix Nit 2 (feedback), align the link (visual).

Not tested: a real screen reader; an intended user's unaided walk (D17, D20 stay with the founder); `person: null` prospect in the browser.
