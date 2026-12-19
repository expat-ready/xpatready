# Journey test: CL-L (bug cluster L, display names), reviewer, 18 Dec 2026

Head 455a655b30fa2c4c0c7d11f68171fb9bf09b8450. Test setup: an isolated copy (rvcll) on :4486 loaded with the configured checkpoint. Live AI was off and the run cost US$0. The copy was stopped afterwards and its database dropped.

## Journeys
1. **Main path.** The case officer opens case C-2026-00001 and wants to see whose filing each form belongs to. Expected: Prepare application offers "Add a form to <Sample name>'s filing" for each person. Result: **held**. The four buttons read Priya Raman, Arjun Nair, Meera Raman and Kiran Raman.
2. **Alternate path.** The case officer opens a Spouse or common-law partner case and adds a sponsor, who files co-filed with no applicants. Expected: the sponsor is named, never "this" or "A person". Result: **held** (the check's QA-412a and QA-412b lines, at 1440 and 390 px). The sponsor's button reads "Add a form to Sample Sponsor S's filing". The submission line reads "Opens once every filing is Ready to file: …, Sample Sponsor S (Not started)."
3. **Submission to IRCC.** The case officer reads why Record the submission is not open yet. Expected: every filing is named by its person. Result: **held**. The line names all four people with their status.
4. **Keyboard only.** Tab to the first "Add a form to …", press Enter, then Escape. Expected: the panel's title names the person, and focus returns to the button. Result: **held**. It took 122 Tabs from the top of the page, which is the case page's existing tab order.
5. **Screen sizes.** Checked at 1440, 1024 and 390 px. Result: **held**. axe found 0 problems on both parts at 1440 and 390 px. There is no sideways scroll at 1024 px.
6. **Error state: no name anywhere.** Expected: "The unnamed person's filing" in the Record dialog legend. Result: **not reachable on sample data**, because no filing is Ready to file and no person lacks a name. I checked it in the code instead (`submission.tsx:252` uses `WhoOf`) and in the pure rule (`atStart`).
7. **Step across the screen boundary.** From Prepare application to the case page's client card. Result: **still "Client A answers on their phone, for everyone travelling."** This is expected. It is QA-1114's case-page part, which waits for UI-9 and is out of scope here.

## Data underneath
Not applicable. The change only alters wording on screen. Adding the sponsor goes through the product's own dialog, not through a script.

## Break it (short)
* A blank or whitespace label now falls through to the next name. On main the button read "Add a form to 's filing".
* Wrong role by URL and two tabs saving at once: not applicable, because the change has no write path.
* As the case officer (user-O), every load of the case page logs two console errors: 403 on `/api/demo/status`. This was already there before this change (review finding 5). A JOURNEY_STRICT run would fail on it.

## Score
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | Journeys 1 to 3 held |
| Next step obvious | 1 | Unchanged; each filing's button names its person |
| Plain words | 1 | Sample names; no "this's" and no "A person" |
| Feedback and state | 1 | The "Opens once…" line names each filing and its status |
| Correct data | 1 | Names match the case's people |
| Error recovery | ½ | The no-name path is checked only in code, not in the browser (journey 6) |
| Accessibility and screen sizes | 1 | axe 0; keyboard path works; no sideways scroll |
| Speed | 1 | No new request; the page settled in about 3.2 s, the same as main |
| Visual quality | 1 | Wording change only |
| Trust and sources | ½ | Names are Sample data; the persona still shows on the case page (QA-1114, still open) |

**9/10, pass** (no criterion at 0).
To raise it: (1) add a browser or WIRED check of the capitalised no-name legend (review Nit 3); (2) finish QA-1114 on the case page using a corrected patch note (review I1).

## Not tested
Not tested: a real screen reader; a walk by an intended user without help (D17 first-use and D20 user pain stay with the founder); 200 % zoom.
