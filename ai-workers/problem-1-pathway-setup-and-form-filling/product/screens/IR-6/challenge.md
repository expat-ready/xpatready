# IR-6 challenge: the case page, Overview first

Fresh challenger (screen-concept part B), 7 Dec 2026, on branch `claude/screens-ir6-overview` from `origin/main` 4c63099. Read: `concept.md`, `design/board.html`, the audit (`design/investor-ready-audit-2026-12-07.md` on `claude/dazzling-dijkstra-3c3aoo`: §2 finding 6, screens 8 and 10, §5), `EXPERIENCE.md` §2, §3, §6, §7, and the app code named below. Paths: S = `prototype/studio`. `domain/TAXONOMY.md` is not in this clone (Unverified for side 1); the team's case screen is not in this clone (Unverified, as the concept says).

## Verdict
**Build after these changes.** The shape is right (Overview, then a sticky in-page index over sections that stay in the DOM). One Blocker: the title rule gives the demo case its key back as the title. Seven Majors: where the data comes from and the touch list. None needs a rethink.

## Objections

### Blocker
**B1. BR-1 puts "SAMPLE-VV-FAMILY-1" back in the demo title.** *Needed for the proof.*
What breaks: BR-1 says "the firm's own reference, when given, replaces the client part". The demo case's own reference **is** `SAMPLE-VV-FAMILY-1` (fact, high: the audit's screen 8.2 shows "C-2026-00001 SAMPLE-VV-FAMILY-1"; `S/api/src/sample-validated.ts:33-35` "SAMPLE_CASE.reference" = "SAMPLE-VV-FAMILY-1"; `cases.tsx:419` renders `data-case-own-reference`). So the S1 title would read "SAMPLE-VV-FAMILY-1 · Visitor visa". That breaks the rule's own last line ("Never the case key … as the title") and the audit's fix 8.2.
Fix: the title is always "<client> family · <combination>"; the firm's own reference sits small beside the case number, inside the `h1`, and keeps `data-case-own-reference` (`check_a24_2_case_list_browser.ts:184,191` read `h1 [data-case-own-reference]`). This changes how A24-2 (`caseWords`) applies to the `h1`, so it is a founder question (Q1).

### Major
**M1. Question 2's recommended source for the program name does not exist on the case page.** *Needed for the proof.*
Fact (high): `CaseInfo` has `combination_id` but no name (`questionnaire.tsx:34`). `/prepare` returns `combination: own!.combinationKey`, a key and not a label (`api/src/case-prepare.ts:721`). The case list's `combination` (`api/src/runtime.ts:1129`, `c.combination.label`) comes from a firm-wide list read in pages (`take` ≤ 100, cursor `after`). The case page loads no list, so a case opened by link or reloaded with `#forms` has no row to read. The only way without an API change is a second list call, `?q=<case_number>`, matched by id (`searchWhere`, `runtime.ts:1144`). That is a workaround, and a second source for one name.
Fix: add `combination` (the label) to the case in `GET /runtime/cases/:id/questionnaire`. That is one field in `api/src/runtime.ts`, `contracts/runtime.ts` and `CaseInfo`, plus a contract test. The touch list then is no longer "case page files only" (Q2, recommendation flipped).

**M2. The board's ring is a figure worked out on the page.** *Needed for the proof.*
The board draws 75 % (= 3/4) beside "Lowest: Child 18 or over, 55%". The server's figure is `case_figure.score`, the **lowest** filing's figure (55 %). `case_figure` leaves out submitted filings (`case-prepare.ts:728-729`, "never holds the case's lowest"; `readiness-figure.tsx:1-5`, "never works it out here"). A 75 % ring and "3 of 4 ready" both come from counting on the page. On the demo case, where filings are already recorded as submitted (audit 8.1), the count also mixes ready with submitted. The audit asked for "3 of 4 applications submitted".
Fix: the ring draws `case_figure.score` with `FIGURE_STATE` words. The line under it gives the count of `figures[]` by the server's own state and `submitted` flag ("1 submitted · 2 ready · 1 not ready"), shown and not scored. Every filing submitted (`case_figure` null): "All applications submitted", with no ring. Or the server adds the count (Q3).

**M3. BR-3's "next step" rule does not cover every case state, and "Nothing waits on you" can be false.** *Needed for the proof.*
`clientCardState` (`client-card.ts:31-40`) has 8 states. Only 3 have a target today: client-answers (the hand-off), confirm (`#agent-view`) and approved (`#readiness-h`) (`cases.tsx:439-447`). "prepare" is plain text with no link. "in-review" and "submitted" show no action. The rule reads neither the government steps nor the decision: after submission, an overdue biometrics letter gives "submitted", which BR-3 turns into "Nothing waits on you". The board pairs "Confirm the answers" (a state before submission) with an overdue biometrics letter (after submission), which cannot happen together. The rule is about the client, not about the person viewing, so "on you" overclaims.
Fix: in the concept, a table with one line per state: label → target → button or no button. Prepare → Forms. In-review → `/cases/:id/review`. Submitted with an open government step → "Record IRCC's step" at `#gov-steps-h`. Submitted with none → "Waiting for IRCC's decision". Closed → the decision line. Loading and failed: as the card shows them today. The words become "Nothing to do on this case now".

**M4. A second "Next", and source-pinned tests the touch list leaves out.** *Needed for the proof.*
`tests/check_bk4c.ts:44-48` reads `cases.tsx` as text and pins the client card's JSX: "break M1 … (no second Next)", `handToClient`, `<HandOff … {...handToClient}`. `check_bk4c.ts:29` pins the `setActor` count per file. `check_bk4a.ts:57,72` counts per-file sites in `runtime/cases.tsx`. The board keeps the client card ("Client questionnaire: every part answered") **and** adds an Overview "Next step". That is two Nexts. A hand-off button moved into `case-overview.tsx` changes those counts.
Fix: one Next only. The Overview's Next step takes over `data-client-card-next` and the `data-client-card=*` states, which the `check_qa427_client_card_browser.cjs`, `check_bk4c_browser.cjs` and `check_qa445` tests read. Add `tests/check_bk4c.ts` and `tests/check_bk4a.ts` to the touch list, with the BK-4c owner's rule kept.

**M5. Sticky offset: headings land under the bars (WCAG 2.4.11).** *Needed for the proof.*
The concept puts the index at "top 0". The frame's header is already `sticky top-0 z-30 h-14` (`components/frame.tsx:122`), so the index must sit at `top-14`. Every jump also relies on `html, main { scroll-padding-top: 4.5rem }` (`styles/index.css:17`): `#agent-view`, `#readiness-h`, `#gov-steps-h`, `#tab-…` and `#a-…`. With a 40 px index that offset is too small, and focused headings sit under the index.
Fix: raise the case page's scroll padding by the index height. Put it on the page wrapper or a CSS variable, rather than on the global rule. If the global rule changes, `styles/index.css` joins the touch list. The test asserts that each jumped-to heading's top is at or below the index's bottom at 1024 and 1440.

**M6. A hash on load lands in the wrong place while the panels above it are still loading.** *Needed for the proof (S3).*
Each panel loads on its own (prepare, documents, notes, steps). Today's scroll effect runs once, when the case view loads (`cases.tsx:400`, `#agent-view` only), and `OfficerPeoplePanel` was placed last so that "its late load never moves them". Reload with `#forms` and the panels above it grow after the scroll.
Fix: scroll on load and again once the panels above have settled (or when the target's position changes, for at most 2 s). An index click pushes a history entry; reading the page while scrolling uses `replaceState` or changes no hash, so Back is not flooded. The `#tab-` and `#a-` handlers (`questionnaire.tsx:882-902`) stay first for their own hashes. The S3 test checks the landing position after the network is idle.

**M7. The Overview's notes and government steps need the staff sign-in.** *Needed for the proof.*
`useCaseNotes` and `useCaseAtRisk`/government steps go through `staffApi`, `enabled: !!token` (`case-notes.tsx:59-62`, `milestones.tsx:27-30`). Without a staff sign-in they never load. "No notes yet" and "No deadline set" would then be false statements.
Fix: a fourth state for these cards, "Sign in as staff to see notes / government steps", with the existing sign-in link. Only the stage deadline shows. The test signs in and also runs once signed out.

### Minor
* **m1. The index has 10 equal links**, against UXL-06's "about 7". "Fees" lives inside `SubmissionPanel` (`submission.tsx:118`; `CaseFees` has no id), so it needs an anchor in a file outside the list. Fix: merge Fees into Submission (and Tasks after Submission), which leaves 9 links or fewer and no new file. *Needed for the proof.*
* **m2. Stages and government steps move near the bottom with no entry in the index**, while the Deadline card is about them. Fix: the Deadline card links to `#gov-steps-h` (or the stage strip), as the At-risk pill already does (`cases.tsx:477`). *Needed for the proof.*
* **m3. "Nearest" deadline:** pick it by the server's `daysLeft`/`missed` (`milestones.tsx:139-142`, `stages.tsx:37`), never by `Date.now()` on the page. *Needed for the proof.*
* **m4. The frame's line still uses `caseWords`** (`cases.tsx:399`), so the board's breadcrumb "Cases › Client A family · Visitor visa" will not appear. Either say the line stays as it is, or add `check_bk3_frame*.ts` to the touch list. *Needed for the proof.*
* **m5. Widths:** UXL-10 and §7 want 375 px. The index row must show that it scrolls (a fade or arrows), with no sideways page scroll. Add 375 to S6. *Needed for the proof.*
* **m6. "family" with a client who is not on the case** (an employer client, `c.employer_link`) would read "<employer> family". Fix: the name comes from `clientOf(c.people)`, else from the principal. Confidence medium: TAXONOMY is not in this clone. *Not built.*
* **m7. On video**, the Next button for the client-answers state is the hand-off "(simulated)", and names keep "(Sample)". These are audit fixes 1 and 2, already Not built in §6b. Say so in the demo walk. *Not built.*

## What is sound
* An index rather than tabs: the Agent view already has the page's one row of tabs (`questionnaire.tsx:877`, EXPERIENCE §2.2), so a second row of tabs would break §2.2. Find-in-page and the 23 test files that read this page's hooks keep working.
* BR-5 (everything stays in the DOM with its ids) and BR-7 (notes moved down) answer audit 8.4 directly.
* Overlap: open draft #5518 (`claude/dreamy-bell-xgnc3i`) touches only `CaseList` (2 lines near `cases.tsx:177`), a different hunk. IR-5's person rows stay in `filing-changes.tsx`, which this row does not touch. Fact, high.
* The readiness and deadline data both exist on the server already. No new rule is needed except M1's one field.

## Back-end plan (element → record → API → rule → test)
| Element | Record | API | Rule | Test |
|---|---|---|---|---|
| Title | Case, Combination.label, participants | GET `/runtime/cases/:id/questionnaire` + `case.combination` (M1) | BR-1 as fixed in B1 | contract parse; browser: demo title has no reference |
| Ring + count | filings, readiness figures | GET `/prepare` `case_figure`, `figures[].state/submitted` | BR-30 lowest (server) | ring = `data-figure-score`; all submitted → no ring |
| Next step | answers, filings, review rounds, milestones, decision | `/questionnaire?mode=sqr`, `/prepare`, `/reviews`, government steps | `clientCardState` + M3 table | one case per state (8 + gov step + closed) |
| Deadline | stage deadline, milestones | `/stages`, government steps (staff) | server `missed`/`daysLeft` | overdue words; none; signed out (M7) |
| Notes line | notes | `/runtime/cases/:id/notes` (staff) | none | count/latest; none; signed out |
| Index | none | none | BR-6 | hash load after idle (M6), offset (M5), axe 375/1024/1440 |

## Questions for the founder (at most 3, recommendation first)
1. **The case title:** **always "<client> family · <program>"**, with the firm's own reference small beside the case number (recommended: the demo case's reference is its key), or the firm's reference replaces the title when one is given (A24-2 as it stands today)?
2. **Where the program name comes from:** **one field, `combination`, added to the case read** (recommended: one source, works on a direct link; a small API change), or a second case-list search by case number on the page (no API change, a workaround)?
3. **Readiness in the Overview:** **the server's lowest figure as the ring, with counts by the server's states** ("1 submitted · 2 ready · 1 not ready", recommended), or a new server count "n of m ready" for the ring (an API change)?

## Lead response

## Agreement

## Build discoveries
