# PF-11s journey test — reviewer, 5 Dec 2026

Commit 84f194f0 · isolated copy `pf11s_rev` on :4483 (AI_LIVE=off, PLATFORM_IDENTITY=local; never :4400) · US$0.
Walked through the builder's check (`tests/check_pf11s_export_browser.ts`, 24/24) plus my own headless Playwright pass on
the same copy (script kept outside the repository). Headless only: no visible-browser walk in this environment.

## Journeys
1. **Owner, main path (keyboard):** Home → My account › Security & your data → Export → Request a download → status
   region focused, "We're making your download…" → row Queued → Ready by itself, region says "Your download is ready…" →
   Download → `firm-data-2026-12-05.zip` (PK) → row Downloaded, note "Download saved…". Held.
2. **Owner of a leaving firm (payment hold):** Plan and billing shows "Your data will be permanently deleted on 3 Feb 2027.
   Download it now…" (date = `hold.deletionDate` from GET /api/platform/billing) → link → Export repeats the line →
   request, Ready, zip. Held.
3. **Admin:** sees the history ("Representative (Sample)", Downloaded), no request or Download, owner-only words; the API
   refuses the Admin's POST (403). Held.
4. **Admin of the held firm:** sees the date and the owner-only words, no link. Held (on Export the line is not shown to
   the Admin: review Nit 3).
5. **Case Officer, wrong role by URL:** no menu entry; `/platform/your-data/export` shows only "Ask your firm's Owner…". Held.
6. **Error — list fails:** a 500 on the list shows "Server down." with Retry; Retry brings the rows back. Held.
7. **Error — request refused:** a 503 shows the server's words "Try later." and moves focus to them. Held.
8. **Firm not leaving:** no panel on Plan and billing, no line on Export. Held.

## Data underneath
One `platform.firm_export.requested` and one `platform.firm_export.downloaded` audit line per walk (counted in SQL);
the row's state DOWNLOADED; no request left the app (no Stripe call); no page or console error.

## Break pass
* **Focus during Download:** activeElement went BODY → note DIV: the pressed button is disabled by `busy`
  (`controls.tsx:37`), so focus drops while the file comes (review Important 2).
* **Widths:** 400 px no sideways scroll, "By" hidden as the concept says; 1024 px no sideways scroll and axe clean, but the
  "By" cell draws "You" one letter per line (review Important 1); 200 % zoom (720 css px) no sideways scroll.
* Double press: guarded (`asking`), and the same operationId is reused, so a repeat is the same request.

## Score (QUALITY.md "Journey score")
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | J1, J2 zip downloaded, row Downloaded |
| Next step obvious | 1 | hold panel's one primary link; one Request button |
| Plain words | 1 | Sample wording, no legal duty (EX3 regex); size order Nit |
| Feedback and state | 1 | one role=status region, Queued → Ready said |
| Correct data | 1 | audit counts, server file name, PK |
| Error recovery | 1 | J6 Retry, J7 server words focused |
| Accessibility and screen sizes | ½ | axe clean; focus lost on Download; By column at 1024 |
| Speed | ½ | Ready within seconds; LCP/CLS not measured (no JOURNEY_STRICT run) |
| Visual quality | ½ | By column "Y/o/u" at 1024 px |
| Trust and sources | 1 | no AI; deletion date from the billing record; Sample labelled |

**8.5 / 10, no 0: pass.** Raise it by: (1) keep the By cell's words on one line at 1024 px; (2) keep focus on the pressed
Download; (3) run the check with `JOURNEY_STRICT=1` for the LCP/CLS line.

## Could not test
A real screen reader; a visible-browser walk; an intended user's unaided walk (D17/D20 stay with the founder); a second
fresh-copy run of the check (one run, 24/24).
