# PL-9 part 1: review, round 1 (fresh reviewer)

"?" help on the demo screens and a help centre at /help (CR-353). Branch `claude/youthful-gauss-hts4mq`, reviewed at exact
commit `56713ea599713bd9fd47a03ef4d52ab6d864681e` (`git diff origin/main...56713ea599`, 22 files). Not risky (REVIEW.md §5):
it touches no money, permissions, schema, migration or CI.

**1 Important, 3 Nit, 0 Pre-existing.** Verdict: **Ship after fixes (Changes)**. One help entry says the wrong thing on
the Client link (link mode) version of a demo screen, and the check does not open that screen.

## Spec (the row's Done when) against the evidence
| Done when | Held? | Evidence |
|---|---|---|
| Browser opens each demo screen, finds a labelled "?", it opens help, Escape closes it, focus returns | Partly | My own isolated copy on :4447: `check_pl9_help.ts` **153/153, exit 0**. Screen 9 is covered only as the signed-in client (`/cases/:id/questionnaire`), not on the client's link (`/link`). See I-1 |
| `/help` lists every entry; each link answers 200 | Yes | H4 passes. The 200 alone cannot fail, because the SPA answers 200 for any path. `routed()` (check_pl9_help.ts:61) is what proves each link is a real route |
| A check fails when a demo screen has no help entry (remove one, it fails) | Yes | I removed `retainer-check` from a scratch copy: `FAIL PL-9 H1: demo screen "6 Retainer (the Code's items)" has a help entry`, 65/66, exit 1. Without the mutation: 69/69, exit 0 |
| No help text names an immigration value (P-170, official values cited) | Yes | `IMMIGRATION_VALUE` (help-entries.ts:149) and the H2 pass. I read all 13 entries: no program, form code, fee or threshold. The retainer entry says only "the regulator's Code list" |
| axe clean | Yes | H3 and H4 axe passes. My whole-page axe on `/help` (not only `[data-help-centre]`) also finds 0 violations |
| Binding: team controls/tokens (P-994), same-tab in-app links (P-993 (1)) | Yes | help-tip.tsx uses only `Button` and `Panel` with tokens. Links are `Link`s, never `target`. My walk: the panel link goes to `/trust` in the same tab and the panel closes |

## Findings
**I-1 Important: the questionnaire help is wrong on the Client link, and the check does not cover it.**
Bug class: help copy contradicts the screen, plus a test gap for one screen variant.
`runtime/questionnaire.tsx:517` places `<HelpTip id="questionnaire" />` inside `SqrOverview`. The Client link renders that
same component (`runtime/link-page.tsx:158`, `Sqr` with `io.mode === "link"`). On that view the screen's own words
(questionnaire.tsx:518) are: "You answer your own questions… to come back later, open your link again and ask for a new code."
The help panel says the opposite (help-entries.ts:89-91): "asks each fact once, **for everyone travelling on the
application**" and "you can stop and come back **at any time**". It also shows the place "Cases › a case › Client
questionnaire" and links "All cases" to `/cases`. That route is wrapped in `KnownPerson` (App.tsx:48), so a person on a
link cannot use it. Research §1 lists screen 9 as "Client questionnaire (`/cases/:id/questionnaire`, **the client's link**)",
so this view is in scope. The binding rule for this row is "help text states only what the app does". The test opens
only the signed-in client view (check_pl9_help.ts:186-188), so it passes anyway.
*Fix:* add a second entry (for example `questionnaire-link`) that uses the link screen's own words ("You answer your own
questions…; open your link again and ask for a new code"), with a link a link person can use (for example `/trust`). Pick
the id from `io.mode` in `SqrOverview`. Add one H3 step that opens the questionnaire through a `/link` URL and checks that "?".

**N-1 Nit: a comment now sits on the wrong route.** Bug class: misplaced trace comment. `modules/platform/routes.tsx:92-93`: the
comment `// PF-19ms (R1.52): the Unmatched inbox` moved from the `/platform/unmatched` line to the end of the new `/help`
line. *Fix:* put it back on line 92.

**N-2 Nit: the self-mutation line proves nothing.** Bug class: tautological assertion. check_pl9_help.ts:69-70 builds `without` by
dropping `DEMO[5][0]`, then asserts `DEMO.some(id => !without.has(id))`. That is always true, whatever H1 does. The real
mutation proof is the manual one (above). *Fix:* run the H1 predicate itself on the reduced set (for example
`!DEMO.every(([id]) => without.has(id))`, shared with the H1 loop through one function), or delete the line and keep the
manual mutation as the record.

**N-3 Nit: "The link works once" is not what the signing link does.** Bug class: help wording overclaims. help-entries.ts:76:
before signing, the link can be opened again (sign-page.tsx `resume` step), and after signing it still opens for the
invoice. *Fix:* "You sign once; after signing, the same link shows only what is left to do, such as paying an invoice."

I checked every other help sentence against the screen code and found them accurate: pricing (Monthly/Yearly toggle, "No card needed", Sample), sign-up
(field errors keep values; check-your-email link), Home (contract.ts COPY: unread, newest first, "Hide until next
reminder", the in-app reminders hint), pipeline ("Move to…", drag, server rules, Lost in List), conflict check
(conflict-panel.tsx:132's "past and current clients, prospects, leads and company contacts"), retainer ("blocks Send" /
"missing" pills, "How we check", "never stops a send"), case overview (three cards: Readiness, Next step, Deadline), form
status (form-status.ts, Evidence drawer, the header copy), submission, release pin (combination.tsx:97 "n draft changes"),
trust.

## Journey test (reviewer, the one score for this check)
Persona: a firm Owner, then a prospective firm on the public pages. Walked on my own isolated copy (:4447, PLATFORM_IDENTITY=local),
headless Playwright from the scratchpad, plus the builder's check for the staff and case screens.
* J1 keyboard only on `/pricing`: one Tab reaches "Help: Choosing a plan", Enter opens it, focus moves into the panel and
  stays there over 8 Tabs, Enter on the link goes to `/trust` in the same tab with the panel closed (1 page).
* J2 sizes: `/help` at 400, 720 (200 % zoom of 1440) and 1024 px, and `/pricing` at 400 px: 0 px sideways scroll. At 400 px the panel takes the full width.
* J3 `/help`: shown in 814 ms. A topic-nav click sets `#retainer-check` and focuses its heading. Title "Help · ExpatReady". An unknown
  hash does nothing harmful. Whole-page axe: 0.
* J4 break: a double click opens one panel. Close returns focus to the "?". A typed email survives opening and closing the help.
  0 page or console errors.

| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | 13 "?" found and opened (153/153) |
| Next step obvious | 1 | one link plus "All help topics" in each panel |
| Plain words | ½ | I-1 (wrong audience on the link), N-3 |
| Feedback and state | 1 | panel title and place line; heading focused on `/help#id` |
| Correct data | ½ | I-1: help states what the link screen does not do |
| Error recovery | 1 | Escape, X and Close; double click; unknown hash |
| Accessibility and screen sizes | 1 | axe 0; keyboard path; 400/720/1024/1440 px |
| Speed | 1 | `/help` 814 ms; no API call |
| Visual quality | 1 | team Panel and tokens; screenshot at 1440 and 1024 px matches the frame |
| Trust and sources | 1 | no immigration value; Sample stated on pricing |
| **Total** | **9/10** | Pass (8 or more, no 0). Fixing I-1 raises plain words and correct data |

## Scorecard (D1-D20, brief)
D1 Requirement fit: Partly (I-1). D2 Data integrity, D3 Reuse, D4 Rule integrity, D6 Freshness, D7 AI trust, D19 Capability closure: N/A (no data
or rules). D5 Stability and recovery: Met (J4). D8 Orientation: Met (the place line). D9 Flow of information: Met. D10 Language and guidance: Partly (I-1, N-3). D11 Feedback and state: Met.
D12 Visual quality and D14 Looks like the team's product: Met (team Button and Panel, P-994). D13 Accessibility and responsive: Met (J1, J2). D15 Speed: Met. D16 Testability: Partly
(the link view is not tested; N-2). D18 Information provenance: Met (P-170 held). D17 First-use intuitiveness and D20 User pain solved: simulated only. BIC-01–20 (case-side screens, EXPERIENCE §6): N/A, because
this row adds help panels only and does not change case-side behaviour.

## Not checked
A real screen reader. An intended user walking it unaided (D17/D20, the founder's). The Client link "?" in a browser
(I-1 rests on code: link-page.tsx:158 to questionnaire.tsx:517). The graph tool (P-86), because one new route has its own test.
I wrote no journey-test file: the caller limited my writes to this review.md, so the journey report is the section above.

## Questions (left-out work, P-582)
* Research G10: should the header "?" (PF-18s) also link to `/help`? The PR asks this too. That is a part 2 row, not a finding here.

Reviewer: Changes 56713ea599713bd9fd47a03ef4d52ab6d864681e

## Round 2 (diff only: `git diff 56713ea599..fcb6174b52`)
**0 Important, 0 Nit, 0 Pre-existing.** Verdict: **Ship (Approve)**. Not risky (REVIEW.md §5). This round read only the diff
(check_pl9_help.ts, help-entries.ts, help-page.tsx, routes.tsx, questionnaire.tsx, plus records).

**Runs (my own isolated copy `rev2_pl9` on :4449, now stopped, US$0):** `check_pl9_help.ts` passed **164/164, exit 0**. It
includes "the client's own link shows its own help, never the staff questionnaire's" (0 found) and "no page error in the
browser" ([]). Mutation on a scratch copy: removing `your-questions` gives `FAIL PL-9 H1: demo screen "9 The client's own
link (/link)" has a help entry`, 69/70, exit 1. The unmutated no-server run gives 73/73, exit 0.

| Round 1 | Status | Evidence in the diff |
|---|---|---|
| I-1 (questionnaire help wrong on the client's link) | Fixed (root cause) | questionnaire.tsx:517 now uses `id={link ? "your-questions" : "questionnaire"}`. The new entry (help-entries.ts:103-111) uses the screen's own link-mode words (questionnaire.tsx:518) and links to the public `/trust`. A new browser step opens `/link` as the partner, with their own code, and asserts that the staff entry is absent. H1 also matches the conditional placement |
| N-1 (comment on the wrong route) | Fixed | routes.tsx:92-93 |
| N-2 (always-true mutation line) | Fixed | the line is removed; the manual mutation is reproduced above |
| N-3 ("The link works once") | Fixed | help-entries.ts:82 now reads "You sign once; …" |

**The breaker's answers, judged:**
* m1 (malformed `/help#` threw an error): fixed. The decode is guarded in try/catch (help-page.tsx:18). The check opens `/help#%E0%A4%A` and relies on the final "no page error" assertion, which passed in my run.
* m4 (staff place names shown to clients): fixed. The client-facing entries now say "Your signing link", "Your own questionnaire link" and "Your case › Client questionnaire". Staff are sent on from the questionnaire to the case page, so the client is the reader there.
* m5 (release pin): fixed. "this page says when the draft matches the release" matches combination.tsx:97 ("draft matches the release" / "n draft changes").
* m2 (help links leave a half-filled form): **accepted**. Same-tab links are binding (P-993 (1)), and every other in-app link on those pages does the same. The sign-up sentence "keeps what you typed" is about a refused send, and the screen does that. Hiding the link while a form has unsaved values is new scope; the PR names it as a part 2 recommendation.
* Overview "?" placement: **accepted**. The breaker did not count it. Its accessible name and place line are correct; moving it is part 2 layout work.

Nothing new in the diff. With the breaker's Major fixed and its Minors fixed or reasonably answered, no Blocker or Major is
open on either side. Journey score unchanged at 9/10; with I-1 fixed it would be 10/10, but I did not walk it again in a
headed browser this round (the browser part of the check covers the link view).

Reviewer: Approve fcb6174b5272527c8b61863c37201b9330b2799a
