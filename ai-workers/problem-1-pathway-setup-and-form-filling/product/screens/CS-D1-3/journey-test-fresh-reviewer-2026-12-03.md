# Journey test: fresh reviewer, CS-D1 part 3 (PR #4841), 3 Dec 2026

Head `8930b76e361903cd22dff2161c3991cc151ac168`. Isolated copy `fr4841` on :4436 (PLATFORM_IDENTITY=local), stopped
after. Sample people and synthetic files only; US$0.

## Journeys
| # | Persona | Goal | Result |
|---|---|---|---|
| J1 | Case officer, 1440 px | "Put the receipt on the line even if the wifi drops" | j_64 W7: sign-in on the line, offline → "Upload paused: reconnecting", back → "Resumed, N%", line Received, stored once |
| J2 | Partner on own link, Pixel 7 | "Send my document from my phone" | j_64 W8 the same; no sideways scroll |
| J3 | Partner, keyboard only, phone | Consent, Tab to "Upload a file…", Enter, choose file | 28 Tabs past the questions; upload done; focus back on the button; "Uploaded ✓" |
| J4 | Partner, infected file (EICAR) | Error: file removed | After the scan: "my-scan.pdf · Removed: this file could not be kept. Please upload it again." + "Upload a new file…"; one email queued |
| J5 | Case officer, 1024 px and 200 % zoom, keyboard | Upload while signed out | Enter on ⋯ › Upload → sign-in on the line takes focus; axe clean; no sideways scroll |
| J6 | Case officer, letter of invitation (no line), infected | Error across the screen boundary | **Wrong:** the partner is emailed to use "the upload button next to Letter of invitation (Sample)", which does not exist on their page (review I-1) |
| J7 | Other firm's staff / partner on principal's line | Wrong role | 404, nothing staged (j_64 W7, W8 fail cases) |
| J8 | Recovery | Reload after the scan | The page reads the removed state again (J4) |

## Automated
* `check_csd1_part3.ts`: 19/19.
* `j_64.ts` with `JOURNEY_STRICT=1`: 26/26.
* Own walk with axe (WCAG 2.2 A/AA): no violations on the link documents section (idle and removed) or on the line with
  the sign-in (1024 px and 512 px).
* No console or page errors.

## Data underneath
* One `case_document` row per upload, with the original's sha256.
* The line is Received once.
* One `msg_outbox` row per quarantined file, under key `case.document.reupload:<file id>`, addressed to the link's own
  address.
* The 410 on read is held.
* For J6, the `msg_outbox` row also exists, and that is the bug.

## Break it
* Not tried: two tabs uploading to the same line. The version in the metadata guards it, and the "changed after you
  opened it" message is handled in `checklist.tsx`.
* A long Unicode person name wraps.
* Two current files with the same name repeat the React key (review N-1, read from the code).

## Score
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | J1–J3 |
| Next step obvious | 1 | "Upload a new file…" beside the removed file; the sign-in card says "choose Upload again" |
| Plain words | 1 | CS-D2's words; no codes shown |
| Feedback and state | ½ | The "Received" chip beside "Removed: … upload it again" on the client page |
| Correct data | ½ | J6: an email whose instruction cannot be followed |
| Error recovery | 1 | Offline and resume; the quarantine survives a failed email (savepoint) |
| Accessibility and screen sizes | 1 | J3, J5, axe, Pixel 7 |
| Speed | 1 | Strict run clean |
| Visual quality | 1 | Screenshots of the line and the link page |
| Trust and sources | 1 | No AI; Sample marked |

**9/10, pass.** Fix to raise it: review I-1 (no email for no-line kinds). Optionally, words under the chip when the
current file was removed.

Not tested: actual email delivery (it stayed QUEUED on the copy), a real screen reader, an intended user's own walk
(D17 and D20 stay with the founder).
