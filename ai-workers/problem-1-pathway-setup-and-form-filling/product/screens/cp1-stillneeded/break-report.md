# Break report: CP1-STILLNEEDED part 2 (R1.101, the family's Still needed list on the client's questionnaire page)

PR #6434, head `0e1849989337f96084727126cc5ac7a03b2b5051`. Isolated copy `brk` on :4435 (xr_studio_brk), AI_LIVE=off, PLATFORM_IDENTITY=local; stopped and removed afterwards.
Fixture: `studio/tests/runtime/cp1-family.ts` (a Visitor visa family case: client, spouse, child of 10; 91 items on a fresh case).
Scope (P-26): this item has no `concept.md`, so the scope is the PR body's "What and why": `cases.tsx` `FamilyStillNeeded`, the `?part=N` door, `?from=`, the fold over 5 items, the refetch on return, and the three new words.
The builder's own check `check_cp1_stillneeded_family_browser.ts 4435 xr_studio_brk` passed 10/10 on this copy before my attempts.

## Findings

### M1 (Major): the father's item opens the mother's part, so the father's questions cannot be reached from the list
- Did: as Client A, opened the fold and read every "Answer these questions" link. Clicked "<client>'s father: 7 answers to give".
- Expected: the father's part (`<person>/parent_2`, section `applicant`).
- Actual: the mother's and father's items both link to `?part=32`; the part that opens is titled "<client>'s mother". Same for the spouse (`?part=61` twice). The father's item never leaves the list from this door.
- Cause: `partOf` matches on `opens.section` plus "the person, or any relative of the person" and takes the first match, `web/src/runtime/cases.tsx:601-602`. Both parents have section `applicant`. The item's `opens` does not name the relative's subject (`engine/runtime/still-needed.ts:47`), so the page cannot tell them apart. Siblings (section `sibling`) map correctly by luck.
- The builder's check only follows the child's first item (`K`), so it misses this.

### M2 (Major): the list pushes the open part below the screen on every step, and the link scrolls to the list, not the part
- Did: ran three cases at 375 and 1024 px wide, 800 px tall. (a) Fold open on the fresh case (91 items), clicked a link. (b) Kept the response to 5 answer items, so the list is not folded, then clicked a link. (c) Same 5 items, used the overview's own "Start" (the questionnaire's `go()`).
- Expected: "the questionnaire stays in reach" (the PR body). After the door or Save and continue, the part's heading is on screen.
- Actual:
  - (a) The part's h1 is at y = 15101 px. The page is at scrollY 0.
  - (b) The list is 902 px tall at 375 px and 782 px at 1024 px. The part's h1 is at y = 1195 and 1043, below the first screen.
  - (c) Same as (b). This happens on every part, because the list sits above every part and `go()` and the link both `scrollTo({top: 0})`.
  - The h1 takes the focus with `preventScroll`, so a sighted keyboard user's focus is off screen.
- Where: the list is placed above every part, not only the overview (`cases.tsx:587`). The link's `window.scrollTo({ top: 0 })` is at `cases.tsx:606`. Folding only above 5 items is at `cases.tsx:608`.

### m1 (Minor): a stale questionnaire view leaves new items with no door and no words
- Did: as Client A with part 3 open, the case officer added a second child in another session. I waited past the 2 s stale time and fired `visibilitychange`.
- Expected: the new person's items open their parts, or at least say where they are done.
- Actual: the list refetched (`refetchOnWindowFocus: true`, `cases.tsx:594`) and shows 26 items for "Sample Second Child" with 0 links. The `sqr` view it maps against does not refetch on focus (`useCaseView`, `cases.tsx:595`; the default is `refetchOnWindowFocus: false`, `web/src/lib/api.ts:63`). So `partOf` returns -1 and the action renders `null` (`cases.tsx:607`). Because an `action` is given, the list's own "where" line is also suppressed. If a part is inserted before others, the old view gives shifted `?part=N` for later items. This fixes itself on the next save or reload.
- The open part itself held: it was still "Personal details" at `?part=3`.

### m2 (Minor): the heading order is wrong
- The list's h2 "Still needed" and its h3 (one per person, plus "Your application") come before the page's h1 "Client questionnaire" in DOM order. A screen-reader user's heading list starts with a level 2. The check's axe run excludes `heading-order` (best-practice tag), so it does not flag this.
- Where: `cases.tsx:587` (the list is rendered before `Questionnaire`).

### m3 (Minor): 85 links share one name
- The fresh case has 85 links all named "Answer these questions". In a screen reader's links list they cannot be told apart. This passes WCAG 2.4.4 (Link Purpose, In Context) only through the surrounding list item.
- Where: `cases.tsx:606` (`NEEDED.openPart`, no `aria-describedby` or `aria-label` naming the part).

## What held
- **Other actors on the API** (`GET /api/runtime/cases/:id/still-needed`):
  - Client A (the case's client): 200.
  - Client B (another client): 404.
  - Case officer: 200.
  - Studio author: 403.
  - Solo representative (not on the case): 404.
  - Unknown or missing `x-actor`: 401.
- **Other actors on the page:** Client B on case A's page gets "This questionnaire is not available to you / No such case.", no list and no case data. The case officer gets the hand-off notice and no list (the builder's F1 fail, confirmed).
- **Private adult:** I marked the spouse private. The client's list then has 0 spouse items and the count "Sample Spouse CP1: 31 still needed". The `sqr` view has 0 spouse parts. All the remaining links still map to their own parts (apart from M1).
- **`?from=`:** opening the page with `?from=user-O` keeps `from` on every link (`?part=N&from=user-O`). After the click, the address still has it.
- **Every other answer item** opens the part with its own title. This includes the merged titles ("Background information (3 of 3) · Government positions"), the "Your application" parts and the sibling parts.
- **Document items:** no link, "Upload this on your secure link." (builder's F2 fail, confirmed). A file uploaded elsewhere leaves the list on return (F3, confirmed).
- **Keyboard:** Tab reaches the fold's summary first ("Still needed: 91", 2 px solid outline), then the questionnaire's controls. The summary is a native `<details>`, toggled with Enter or Space. After a link, focus lands on the part's h1 (but see M2).
- **Widths:** the builder's axe WCAG 2.2 A/AA run and the no-sideways-scroll check pass at 375, 1024 and 1440 px on this copy. No page error in any run.
- **Out-of-range part numbers:** the links are always within the parts; `?part=` clamping is the existing `Sqr` code (not this PR).

Verdict: Changes 0e1849989337f96084727126cc5ac7a03b2b5051

## Round 2 (head `630856524e223fa10442daca5f23cf231fd27085`)

Isolated copy `brk2` on :4435 (xr_studio_brk2), AI_LIVE=off, PLATFORM_IDENTITY=local; web built from the head; stopped and removed afterwards. Fresh `cp1Family` cases (85 answer items each). The builder's `check_cp1_stillneeded_family_browser.ts 4435 xr_studio_brk2`: 13/13 on this copy.

### Round 1 findings, re-tried
- **M1 (father opens mother's part): fixed.** For every one of the 85 answer links, I opened its `?part=N` and compared the part's h1 with the title in the item's id (`answer:<person>|<title>`): 0 mismatches. The father's item opens "<client>'s father". In the client's view no person has two parts with the same title, so the engine's merge by person and title (`engine/runtime/still-needed.ts:44`) cannot hide a second part.
- **M2 (part off-screen): fixed.** When a part is open, the list is gone (`cases.tsx:611`). After a link, focus is on the part's h1 at y = 238, scrollY 0, at 1024 px.
- **m1 (new person, no link): fixed.** The case officer added a second child in another session. After the 2 s stale time and `visibilitychange`, the page sent exactly one still-needed read and one questionnaire re-read. All 22 of the new child's items have working links and none fall back to the "not placed" words.
- **m2 (heading order): fixed.** The h1 comes first; the list's h2 now follows the parts' h2s.
- **m3 (identical link names): fixed.** 85 links have 85 different names, e.g. "Answer these questions: <client>, National identity document: Do you hold a national identity document?" (`cases.tsx:617`).

### New attempts
#### m4 (Minor): Back from a part loses the client's place in the list
- **Did:** opened the fold at 1440 px and followed the 6th link. Then pressed the browser's Back button.
- **Expected:** to land back at the list, with the fold still open, and go on to the next item.
- **Actual:** the overview came back at scrollY 0 with the fold closed. The list starts at about y = 5130 on a 5210 px page. To reach the next item, the client has to scroll about 5000 px and open the fold again, every time.
- **Where:** the link calls `window.scrollTo({ top: 0 })` (`cases.tsx:617`). The fold's open state lives only in the unmounted component (`cases.tsx:611`, `618`). This is new in round 2: the list used to sit at the top.

#### m5 (Minor): the sent-back document and its reason are now the last thing on the page
- **Did:** measured where the fold sits on a fresh family case, 800 px tall.
- **Actual:** at 375 px it starts at y = 5655 of 5737. At 1024 px: 5179 of 5261. At 1440 px: 5131 of 5213. It comes after every part row.
- **Why it matters:** a client who opens the questionnaire does not see the child's sent-back photo or the firm's reason unless they scroll to the very end.
- **Where:** `cases.tsx:587`, which places the list after `Questionnaire`. The builder raised this as a question for the tech lead (a slot in `questionnaire.tsx`, ruled out by PL-17). I record it as Minor, not as a request for new scope.

### What held (round 2)
- **`?part=` empty, invalid or out of range:** I tried `?part=`, `abc`, `0`, `-3`, `1.5`, `999` and `?from=user-O&part=`. `Sqr` clamps each one to a real part: part 1, or the last part for 999 (`questionnaire.tsx:478`). A part is always shown, so hiding the list there is consistent. In no case was the overview shown without its list.
- **No request loop:**
  - Idle on the overview for 8 s: 0 requests.
  - To force unplaced items, I intercepted the view to drop 3 sections. The 3 items showed "Answer this in the questionnaire above." The page sent 2 view reads in 10 s (the first load and one re-read), then stopped.
  - On the next `visibilitychange`: one still-needed read and one view re-read, then nothing.
  - The effect is keyed on `unplaced` and `dataUpdatedAt` (`cases.tsx:609-610`), so it is bounded.
- **Private adult (the spouse marked private):** 56 answer items, all linked, none unplaced. No repeated requests.
- **`?from=`:** kept on every link (`?part=N&from=user-O`).
- **Back and forward:** Back restores the overview with the list. Forward restores `?part=10` with no list.
- **Keyboard (1024 px):** Tab from the fold's summary reaches the first link. Enter opens part 5 "National identity document", with focus on its h1.
- **Widths:** no sideways scroll at 375, 1024 or 1440 px, nor at 512 × 400 (200 % zoom of 1024). The builder's axe runs pass at 375, 1024 and 1440 px. No page error in any run.

Verdict: Approve 630856524e223fa10442daca5f23cf231fd27085 (two Minors, m4 and m5, for the tech lead's follow-up question; nothing Major or Blocker).
