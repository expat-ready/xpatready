# Journey test: PF-113 part 2 (R1.113, maintenance mode screens), reviewer role, 4 Dec 2026

Head `17badbb600`. My own isolated copy `pf113r` :4471 (live AI off, no model calls, US$0), Chromium via Playwright, headless (no visible-browser pane in this cloud copy). My walk script is in the session scratchpad and is not committed. The builder's `check_pf113_maintenance_browser.ts` re-ran here **23/23**, and `check_pf113_maintenance_web.ts` **13/13**.

## Journeys
1. **Platform Owner turns maintenance on** (main path, keyboard only, 1024 px). Tab ×10 reaches "Turn on maintenance", Enter opens the dialog with focus on the English message. A 501-character French message gives a 422 on French with the focus there; shortened to fit, the save succeeds. The "Maintenance is on…" status line, the band ("no end time given") and the history all show. No sideways scroll. **Held.**
2. **Support staff (no key)** sees the band, no menu entry, and the page is refused in words (builder suite B2, re-run). **Held.**
3. **Firm user mid-typing** meets the maintenance page with both messages and the end in the reader's own time zone (Asia/Kolkata in my walk; UTC in the suite), and focus on the heading. Turn off with an end 2 h ahead: the page returns by itself in about 30 s, the typed text is kept, no toast, focus is back, "back" is announced (suite B3, re-run). **Held.**
4. **Error: 422 and 409, a change by someone else meanwhile**: field words, "Nothing changed", "Changed by Second Owner (Sample)" with nothing sent (suite B1). **Held.**
5. **Recovery: the probe meets a plain 503 during maintenance** (a proxy or load balancer while the API restarts). The probe ran once and then **never again** over 72 s, and "next check at …" stayed in the past. After Turn off: **still on the maintenance page after 36 s**. **Failed** (`components/maintenance-page.tsx:57-60`, review finding 1).
6. **Wrong role by URL**: Support opening `/system/maintenance` is refused, and the server refuses too (403, part 1). **Held.**
7. **Screen boundary**: console Turn on → firm page closes → Turn off → firm page back (journey 3). **Held**, apart from journey 5.

## Data underneath
One history line per change, with the actor's name joined and no `staff:` text in the UI. A Send that met maintenance stored nothing; Send again stored the message once (suite B3). The indicator returns only `{on, estimatedEnd, known}` (part 1 suite MM12, read).

## Break-it (short)
Plain 503 on the probe: Important (journey 5). 501-character French: refused on its field. Long text wraps. Double press on Check now is ignored while busy. "Turn off" looked faint in screenshots: a transition frame, legible once settled (`rgb(153,27,27)`), axe 0.

## Score
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | journeys 1, 3 |
| Next step obvious | 1 | one primary action per state; Check now |
| Plain words | 1 | concept §5 words; French marked Sample |
| Feedback and state | 1 | status line, band, "Checking…", field errors |
| Correct data | 1 | one history line per change, nothing sent twice |
| Error recovery | ½ | journey 5: a plain 503 strands the page |
| Accessibility and screen sizes | 1 | axe 0 at 375/1024/1440, keyboard, 200 % zoom (focus-only tooltip is a Nit) |
| Speed | 1 | return in 30.05 s against a 35 s budget; the band reads the cache |
| Visual quality | ½ | team look; the ExpatReady mark is missing on the firm page (concept §4) |
| Trust and sources | 1 | who, when, why on every change; Sample labelled; no AI |
| **Total** | **9/10** | pass |

To raise it: re-arm the probe timer after any non-open probe (error recovery), then add the mark (visual).

**Verdict: pass (9/10).** The open Important (journey 5) still blocks Approve in the review.

Not tested: a real screen reader, an intended user's unaided walk (D17, D20: the founder's), a visible-browser walk (headless only here).
