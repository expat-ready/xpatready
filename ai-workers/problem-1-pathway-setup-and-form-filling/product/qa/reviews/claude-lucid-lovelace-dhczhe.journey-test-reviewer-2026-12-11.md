# Journey test: CP1-STILLNEEDED part 1 (portal "Still needed"), reviewer, 11 Dec 2026

PR #6419, head `f8cbc8a3edcf6410b1cff0c296f174aafc054b11`. The copy was `rvcp1` on :4481 (AI_LIVE=off, PLATFORM_IDENTITY=local), stopped afterwards. Every person is Sample (CP1 fixture `tests/runtime/cp1-family.ts`); US$0. The browser was headless Chromium, driven only through what a person sees. I signed in on the portal's own sign-in screen with an email and password, then clicked the case card. Screenshots are git-ignored, in `studio/var/rv/` and `studio/var/cp1sn-shots/`.

## Journeys
1. **Main path (client, principal).** *"What does my firm still need from us?"* Sign in, open the case, read "Still needed". **Held.** Sign-in took about 1.0 s. The list drew 0.22 s after the click. Items are grouped by person. The child's sent-back fee receipt shows "From your case officer: Sample: the photo is blurred…".
2. **Alternate (client completes one).** An upload as the client login; then a focus returns to the window. **Held.** The item left without a reload (B2) and the other items stayed.
3. **Staff completed one.** **Held.** "Received by your case officer on 11 December 2026 ✓" is shown and the line is no longer an item (B3, R3).
4. **Private adult.** The spouse is marked private. **Held.**
   * The family reads only "Sample Spouse CP1: 19 still needed".
   * The spouse's own link reads their own 19 items.
   * A staff-completed line of the spouse's stays off the family's list (probe).
5. **Empty.** **Held.** The server's empty answer draws "Nothing needed from you right now." (B6, P6).
6. **Error (read fails).** **Held** (code only, not walked). A failed read draws the portal's "Try again" box in this section only (`case-page.tsx:69`).
7. **Wrong role by URL.** **Held.**
   * Client B on Client A's case address: "We can't find that case" (B5).
   * Client B's API call: 404.
   * Another firm's staff (`user-S`) on the family door: 404.
   * No session: 401.
   * An own link before "Read this first": 403 in words.
8. **Recovery (reload, focus).** **Held.** A reload redraws the list. A focus refreshes it once.
9. **Across the boundary: an adult uploads on their own link.** **Held in behaviour, not in the checks.** The item leaves and is not called the case officer's (review I1).

## Data underneath
* The upload moved the line Requested → Received once (its version went up by one).
* A Not applicable line kept its file: `case_document` still has 1 current row.
* An own-link upload is stored as `person:<subject>`.
* Nothing is stored by the read itself (the checklist rows it may create already existed: review X2).

## Break it (about 15 min)
* **Private adult with a staff-completed line:** no leak to the family.
* **Another firm's staff:** 404.
* **200 % zoom at 1024 px:** no sideways scroll.
* **Long names:** they wrap (`overflow-wrap:anywhere`). The 375 px header wrap is the builder's pre-existing note.
* **Two private adults with the same name:** their React keys collide (review N3, Minor).
* **A fresh family case:** 59 items, 4,834 px tall (Minor, review Q3). Some parts do not fit the person, for example a common-law declaration for a 10-year-old (Pre-existing, review X1).

## Score
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | The client sees every open document and part, each under its person |
| Next step obvious | ½ | One line says "on your secure link", but the portal has no door to it yet (part 2, by design) |
| Plain words | ½ | Mostly plain. Some questionnaire part labels read oddly ("Entries in "Employment": add them, or say none apply", "Applicant: 3 answers to give") |
| Feedback and state | 1 | Skeleton while loading, refresh on focus, the empty line, the private count |
| Correct data | 1 | API, database and probe agree (states, versions, uploader, privacy) |
| Error recovery | 1 | A "Try again" box for this section only; the one 404 for a wrong case |
| Accessibility and screen sizes | 1 | axe 0 at 375/1024/1440; 200 % zoom with no sideways scroll; keyboard reach (30 Tabs past the list) |
| Speed | 1 | List 0.22 s after the click; sign-in about 1.0 s |
| Visual quality | ½ | Clean team look, but a 59-item wall pushes "Updates on this case" far down |
| Trust and sources | 1 | The firm's note is labelled "From your case officer"; the Sample banner is on; no AI |

**8.5 / 10. Pass** (8 or more, and no criterion at 0).

## Fixes that would raise the low scores
1. **Visual quality and plain words:** collapse each person's answer parts behind a count, documents first (for the founder, P-473).
2. **Next step obvious:** part 2's doors on the links.

## Not tested
A real screen reader; an intended client's unaided walk (D17/D20 stay with the founder); the platform sign-in mode.
