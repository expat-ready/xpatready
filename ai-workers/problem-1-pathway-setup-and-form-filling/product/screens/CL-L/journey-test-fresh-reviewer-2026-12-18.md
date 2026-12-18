# Journey test: CL-L (bug cluster L, display names), fresh reviewer, 18 Dec 2026

Head da4fb636961b9248cef28c83a3fb0631eb26504d. Test setup: an isolated copy (frcll) on :4487, with nothing loaded before the check. The check loaded the configured checkpoint itself. Live AI was off and the run cost US$0. The copy was stopped afterwards and its database dropped.

## Journeys
1. **Main path.** The case officer opens C-2026-00001 to see whose filing each form belongs to. Expected: "Add a form to <Sample name>'s filing" for each person. Result: **held**. The names are Priya Raman and the rest of the family, with no "Client A" (the check, at 1440 and 390 px).
2. **Alternate path.** The case officer opens a Spouse or common-law partner case through the product's own Open a case dialog, then adds a sponsor through Add sponsor. Expected: the co-filed sponsor's filing is named. Result: **held** at both widths. The buttons read "Add a form to Sample Sponsor S's filing", and the submission line reads "…, Sample Sponsor S (Not started)."
3. **Submission to IRCC.** The case officer reads why Record the submission is not open yet. Expected: every filing is named. Result: **held**. The "Opens once every filing is Ready to file: …" line names each person with their status.
4. **Keyboard only.** Focus the first "Add a form to …" button, press Enter, then Escape. Expected: the panel title names the person, and focus returns to the button. Result: **held** at 1024 px and at 200 %.
5. **Screen sizes.** Checked at 390, 1024 and 1440 px, and at 200 % zoom. Result: **held**. axe found 0 violations on both parts at 390 and 1440 px. There is no sideways scroll at 1024 px or at 200 %.
6. **Error state: no name anywhere.** Expected: "The unnamed person's filing", starting with a capital. Result: **not reachable on sample data**. I checked the pure rule instead, and a mutation test: with the legend changed back to `whoOf`, the WIRED line fails.
7. **Step across the screen boundary.** From Prepare application to the case page's client card. Result: the card still reads "Client A answers on their phone, for everyone travelling." This is expected. It is QA-1114's case-page part, which waits for the lane that owns `cases.tsx`.

## Data underneath
The change is wording only, with no write path. The sponsor in journey 2 was added through the product's own dialog, not through a script.

## Break it (short)
* A blank or whitespace label: the helper moves on to the next name. On main the button read "Add a form to 's filing".
* Wrong role by URL and two tabs saving at once: not applicable, because there is no write path.
* As the case officer, the page logs two 403 errors on `/api/demo/status`. This was already there before this change (fresh-review finding 2).

## Score
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | Journeys 1 to 3 held |
| Next step obvious | 1 | Each filing's button names its person |
| Plain words | 1 | Sample names; no "this's" and no "A person" |
| Feedback and state | 1 | The "Opens once…" line names each filing and its status |
| Correct data | 1 | The names match the case's people |
| Error recovery | ½ | The no-name path is checked only in code and by mutation, not in the browser |
| Accessibility and screen sizes | 1 | axe 0; keyboard works; no sideways scroll at 1024 px or 200 % |
| Speed | 1 | About 3.0 to 3.3 s to settle; no new request |
| Visual quality | 1 | Wording change only |
| Trust and sources | ½ | Names are Sample data; the persona still shows on the case page (QA-1114, still open) |

**9/10, pass** (no criterion at 0). To raise it: finish QA-1114 on the case page with the PR body's patch note. Add a browser check of the no-name legend once sample data can reach it.

## Not tested
Not tested: a real screen reader, a walk by an intended user without help (D17 and D20 stay with the founder), and the Record and correction dialogs in a browser.
