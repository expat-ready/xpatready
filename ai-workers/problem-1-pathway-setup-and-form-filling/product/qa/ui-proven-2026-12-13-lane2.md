# UI proven for M3, lane 2: 13 Dec 2026 (P-1009)

The qa lane's "M3 scoring lane 2" (Lead 7's full-power plan, 13 Dec). Each screen is scored against EXPERIENCE.md §6 (BIC-01 to BIC-20) and §7 (UXL-01 to UXL-14) at 1440, 1024 and 375 px, with an axe-core scan and a journey-test score out of 10. A screen counts for M3 at **8 or more with no Must failed**. A Not met or Partly is a **Must** when it also breaks an [M] line in EXPERIENCE §1 to §5 (§6 "Severity"). Otherwise it is a Should.

**Run:** main **1624c66b8** (#6660). Isolated copy `qa_l2` on :4471 (AI_LIVE=off, PLATFORM_IDENTITY=local), loaded with the configured checkpoint (family case SAMPLE-VV-FAMILY-1). The copy was stopped afterwards. The demo (:4400) was not touched. Cost US$0.
**Method:** `prototype/studio/tests/qa/ui_proven_lane2_2026_12_13.ts` runs each screen at 1440×900, 1024×768 and 375×812 px, plus 720×450 px (200 % zoom of 1440). At each width it takes a screenshot, runs axe-core with the WCAG 2.0/2.1/2.2 A and AA tags, checks for sideways scroll, counts primary buttons per panel, measures target sizes and type sizes, reads the heading order, looks for icon buttons with no tooltip and for unchunked ids, and records the 25-stop Tab walk at 1440 (focus ring and covered focus). The run was done twice, and both runs gave the same results apart from 2 words on one screen. Each screen's journey was then walked by script: open, act, err, recover and keyboard. Measures are in `reports/2026-12-13-milestone-ui-lane2/metrics.json`. Screenshots (58, git-ignored by `.gitignore:79`) are under `reports/2026-12-13-milestone-ui-lane2/shots/` in this cloud copy only. Rerun the check to see them.

**Lead's addition (13 Dec):**
* **PL-9a and PL-9b** are both in #6469 (merged 12 Dec 05:57Z). 9a is the "?" beside a step and 9b is the `/help` centre. Each is scored as its own row below.
* **PL-16c-1 and PL-16c-2:** no row, PR or commit on main uses either name. PL-16c merged as one PR, #6513 (12 Dec 08:02Z, migration). Both of its parts are on main, so each is scored as its own row: **-1** is the client wording on the Shared library field screen (`client-words-panel.tsx`), and **-2** is IRCC's country list from the release, which the client meets as the country picker in the questionnaire (208 options, part 8).

## Summary

| Row | Screen | Score /10 | Musts failed | Counts for M3 |
|---|---|---|---|---|
| PL-8 | Public status page `/status` | 9.5 | none | **yes** |
| PL-9a | "?" help beside a step (case overview's tip and panel) | 9 | none | **yes** |
| PL-9b | Help centre `/help` | 9 | none | **yes** |
| PL-11 | Accessibility statement `/accessibility` | 9.5 | none | **yes** |
| PL-16c-1 | Shared library › Fields › a field: Client wording | 8.5 | BIC-13 (errors not on the field, §2.10) | **no** |
| PL-16c-2 | Client questionnaire: country picker from the release's list | 9.5 | none | **yes** |
| PL-17 | Client questionnaire (parts, ≤ 5 boxes) | 9 | none | **yes** |
| PL-22-K4 | Program structure `/structure` | 9 | none | **yes** |
| PL-22-K5 | Case home `/cases/:id` | 8.5 | §5 decision numbers on the main path (BIC-19) · BIC-14 (18 icon-only menus with no tooltip, §2.10) | **no** |
| ADOPT-05 | Staff shell: grouped nav, crumb, page scaffold (`/platform/team`, Owner) | 9 | none | **yes** |

**8 of 10 count** (PL-8, PL-9a, PL-9b, PL-11, PL-16c-2, PL-17, PL-22-K4, ADOPT-05) after the Lead's ruling P-1012. On the first scoring, 5 of 10 counted (see below). axe-core found **0 violations of any impact** on all 10 screens at 1440, 1024 and 375 px. No screen scrolls sideways at 375 px or at 200 % zoom. Focus was never hidden in the 1440 Tab walks. Bugs: **0 Blocker · 0 Critical · 5 Major · 4 Minor open** (QA-1120 to QA-1129; QA-1125 closed by P-1012 (2)) (in `qa/BUGS.md`; the numbers are a block clear of the open qa PRs' QA-1090 and QA-1091 and of the sibling lane).

**Rescored under P-1012 (Lead 7, 13 Dec 15:45 IST; same run, same evidence, no new walk):**
1. Off-scale type (13 px, 11 px, 20 px headings) counts **once, app-wide**, under PL-22b/c (QA-1110), not per screen. That lifts the BIC-19 type-size Must from PL-16c-1, PL-16c-2, PL-17 and K5, and the ½ for visual quality that the type sizes cost K5. QA-1123 now stands for that one app-wide count.
2. Tree expand and collapse arrows that have an accessible name need no tooltip. K4's only Must goes, and QA-1125 is closed (`qa/BUGS-CLOSED.md`). This does not cover K5's "Actions for …" menu buttons (QA-1121), which are icon-only buttons and not disclosure arrows.
3. The scorecard wins over K4's row: "See where used" must be a visible link, and the tooltip only explains. QA-1126 is now a Gap, built by QA1126-WHERE-USED. BIC-14 for K4 is Partly, a Should, not a Must. No §1–§5 [M] line is broken, because the reason itself is shown on hover and focus.

**First scoring (before P-1012):** 5 of 10 counted (PL-8, PL-9a, PL-9b, PL-11, ADOPT-05).

Journey criteria in each section, in order: task · next step · plain words · feedback · data · recovery · a11y and sizes · speed · visual · trust.

## PL-8: public status page
Shots: `pl-8-public-status-page-{1440,1024,375}.png`. Signed out, `/status` answers 200 and lists App, Client links, Email, File uploads and IRCC form fill, each "Working" with an icon. It says "Checked at …" and updates every minute. The footer links to Status and Accessibility, and `/trust` links to `/status` (1 link). Settled in 248–285 ms. Type sizes 12/14/16/24.
* **BIC:** 01–10, 12, 13, 15–17 N/A (no input, no facts, no filing) · 11 Met (no competing primary) · 14 Met (each chip is text plus an icon, and each part has a one-line description) · 18 Met for the normal state; Not working and maintenance were not re-walked (row check `check_pl8_public_status_browser.ts`) · 19 Met · 20 Met (keyboard reaches every link; 720 px has no sideways scroll).
* **UXL:** 01, 03–06, 08, 10, 12 Met · 02, 07, 11, 13 N/A · 09 Met (no primary; links ≥ 24 px) · 14 Met (status in words and an icon).
* **Journey 9.5:** 1 · 1 · 1 · 1 · 1 · ½ (the failure and maintenance states were not seen in this walk) · 1 · 1 · 1 · 1.

## PL-9a: "?" beside a step (the case overview)
Shots: `pl-9a-help-tip-on-the-case-page-open-{1440,1024,375}.png`. The case page has 3 tips. The overview's "?" (32×32, named "Help: The case overview") opens the side panel with 2 sentences, one link ("All cases") and "All help topics". Escape closes it and focus returns to the "?". "All help topics" goes to `/help#case-overview` with focus on that entry's heading.
* **BIC:** 14 **Partly** (Should): the "?" has a `title` tooltip, which shows on hover but not on keyboard focus · 18 Met · 19 Met in the panel (14 px, one heading, Close only) · 20 Met (keyboard opens and closes it; focus returns) · the rest N/A.
* **UXL:** 02 and 03 **Partly** (Should): at 1440 the "?" floats alone at the right edge, 30 px above the Deadline card, not beside the cards' area or a heading, so it is not clear at a glance which step it explains (shot 1440) · 05 Met (side panel, Close right) · 09 Met (32 px ≥ 24) · 10, 11 Met · 14 Met.
* **Journey 9:** 1 · ½ (where the "?" belongs) · 1 · 1 · 1 · 1 · 1 · 1 · ½ (placement) · 1.

## PL-9b: help centre `/help`
Shots: `pl-9b-help-centre-{1440,1024,375}.png`. Public. 15 topics, each in a card with where it applies, 2–3 sentences and one link. All 8 distinct links answer 200. `#id` anchors focus the heading.
* **BIC:** 14, 18, 19 Met (12/14/16/24 px) · 20 Met (axe 0; Tab walks the topic links then the cards) · the rest N/A.
* **UXL:** 06 **Not met** (Should): 15 equal-weight topic links in one block, with no grouping (for example Firm, Cases, Client) and no search → **QA-1128** · 05 Partly (no search box, which a help centre usually has) · 09 Met (standalone links are 17 px tall, but rows are 28 px apart, which meets the WCAG 2.5.8 spacing exception) · 10, 11 Met.
* **Journey 9:** 1 · 1 · 1 · ½ (15 cards and no search: finding a topic means scrolling or scanning) · 1 · 1 · 1 · 1 · ½ (flat link wall) · 1.

## PL-11: accessibility statement `/accessibility`
Shots: `pl-11-accessibility-statement-{1440,1024,375}.png`. Public. It is dated "As of 12 December 2026" and covers its aim (WCAG 2.2 AA, "not a certified claim"), what was checked, how it is tested, known exceptions (the toast that can cover a control, faint focus in dark theme, automated checks are partial) and how to report a barrier.
* **BIC:** 18 Met · 19 Met (12/14/16/20 px) · 20 Met · the rest N/A. **UXL:** all applicable Met.
* **Journey 9.5:** 1 · 1 · 1 · 1 · 1 · 1 · 1 · 1 · 1 · ½ (it says no public contact address for accessibility exists yet: a barrier can only be reported through the firm or in-app help).

## PL-16c-1: client wording on the Shared library field screen
Shots: `pl-16c-1-…-{1440,1024,375}.png`, `pl16c1-long-1440.png`, `pl16c1-bad-slot-1440.png`. Signed in as Configuration author, field `person.birth_country` (checkpoint: 42 placements ACCEPTED, the rest none). The panel shows the state chip (None, Drafted or Accepted), a sentence on what it is, the box with its 20-word rule and the slots in words, and "Accept this wording" (outline). Entering 26 words, or an unknown `{him}`, answers 400. Nothing is saved and the typed words are kept.
* **BIC-13 Not met, Must (§2.10 [M] "errors … on the field") → QA-1124:** the reason appears only in a toast at the bottom right ("Keep it to 20 words at most (it has 26) …"; "Only {you}, {your} … may be in braces …"). The toast covers the field's hint, the box is not marked `aria-invalid`, and nothing is shown at the field or in a summary. The words are good. The place is wrong.
* **BIC-19 type size (counted once app-wide under P-1012 (1), QA-1123; not a Must here):** the state chips (v1, AI-proposed, None, Not marked) are 11 px.
* BIC-04 Partly (Should): the 20-word limit is stated, but there is no live count · BIC-11 Met (the one filled button in the panel is "Save placement as draft"; Accept is outline) · BIC-18 Met (chip states) · BIC-20 Met (axe 0; the box is labelled).
* **UXL-09 Not met** (Should): at 375 px the primary "Save placement as draft" is 36 px tall, under the founder's 44 px (P-795) → **QA-1122** · UXL-12 Met · UXL-14 Met.
* **Journey 8.5:** 1 · ½ (Accept beside a filled "Save placement as draft" for another job) · 1 · ½ (error in a toast only) · 1 · ½ · 1 · 1 · 1 · 1.

## PL-16c-2: IRCC country list from the release (the client's country picker)
Shots: `pl-16c-2-…-{1440,1024,375}.png`. As Client A, part 8 ("Personal details (2 of 8)"). "Country of citizenship" is a native select with "Choose…" and 207 countries in IRCC's spelling ("Antigua And Barbuda", "Burma (M…"). It is read from the pinned release (PL-16c's own check covers the pinning). Each question has "Why we ask". The part has 3 questions. "Save and continue" is 44 px at 375.
* **BIC-19 type size (counted once app-wide under P-1012 (1), QA-1123; not a Must here):** "Part 8 of 106 · …" and "✓ Saved" use the one-off `text-[13px]`.
* BIC-02 Met (Why we ask) · BIC-04 Met (optional is marked in words; "Choose…" is not a value) · BIC-20 Met (the select is labelled; typing a letter jumps) · UXL-09 Met (44 px) · UXL-13 Met (native select) · the rest N/A or Met.
* **Journey 9.5:** 1 · 1 · 1 · 1 · 1 · ½ (reload and back were not walked on this part) · 1 · 1 · 1 · 1. Before P-1012 the ½ was on visual quality (13 px meta line). That ½ is lifted and the recovery ½ is new: the score stays 9.5.

## PL-17: client questionnaire, ≤ 5 boxes per part, one part per relative
Shots: `pl-17-…-{1440,1024,375}.png`, `pl17-after-empty-save-375.png`. As Client A at 375 px: "Part 1 of 106 · Details of visit to Canada (1 of 2)" is prefilled from the checkpoint and has Why we ask, Save and continue (44 px) and Save and come back later. "Save and continue" with blanks saves and moves on, so incomplete counts as normal (BIC-04 Met).
* **BIC-19 Not met (Should part) → QA-1127 (UX · Major):** part 1 shows **10 answer boxes**: the address question has 7 boxes, plus 3 single questions. §6 says "client pages hold at most five inputs per page". PL-17 counted questions, not boxes. The whole family questionnaire is **106 parts** ("Part 1 of 106"), which works against the row's aim, "a shorter family questionnaire" (UX-12).
* **BIC-19 type size (counted once app-wide under P-1012 (1), QA-1123; not a Must here): one-off `text-[13px]`** on "Part n of N" and "Saved" → QA-1123.
* BIC-02 Met · BIC-04 Met ("(optional)" in words, no asterisks) · BIC-10 N/A (a linear client flow) · BIC-18 Met ("✓ Saved") · BIC-20 Met (Tab order: Back, the boxes, each "Why we ask", Save) · UXL-09 Met (44 px) · UXL-10, 11 Met · UXL-14 Met.
* **Journey 9:** 1 · 1 · 1 · ½ ("of 106" is daunting and there is no sense of sections done) · 1 · 1 · 1 · 1 · 1 · ½ ("Confirmed by the officer." reads oddly on prefilled sample answers the client has not seen).

## PL-22-K4: Program structure
Shots: `pl-22-k4-program-structure-{1440,1024,375}.png` (and `-375-full`), `k4-retire-hover-1440.png`. As Configuration author. The "Can't retire yet …" sentence shows **0 times** in rows (9 hidden description targets remain for `aria-describedby`). A disabled Retire, on hover or focus, shows the full reason as a tooltip ("Can't retire yet: "Visitors", "Visitor visa" and 6 more … retire those first. Open cases and earlier releases keep everything either way."). At 375 px the tree stacks with no sideways scroll. Type sizes 12/14/16/24.
* **BIC-14, chevrons: Met under P-1012 (2)** (they have an accessible name; QA-1125 closed). First scoring: Not met, Must → the 9 tree chevrons ("Collapse Temporary residence" …) are icon-only, with an aria-label but no tooltip on hover (none appeared, `title` null).
* **BIC-14 Partly, Should → QA-1126 (now a Gap · Minor, P-1012 (3): the link must be visible; row QA1126-WHERE-USED):** K4 says the "See where used" link is "kept inside the reason". The tooltip holds no link (0 links), and BIC-14 says a tooltip "holds nothing needed to act", so the row and the bar disagree.
* UXL-01 Partly (Should): the selected "Retail 5" segment is the same filled blue as the page's primary "+ Add", so two elements are equally loud · UXL-11 Partly (Should): at 375 the "Used by" column ("2 releases · 1 open case") is not shown on the stacked rows · BIC-11 Met (one primary, "Add") · BIC-18, 19, 20 Met · UXL-09 Met (no primary under 44 at 375 apart from the segment; chevrons are 20 px, but spacing passes the WCAG 2.5.8 exception).
* **Journey 9:** 1 · ½ (no visible way to where-used beside a disabled Retire) · 1 · 1 · 1 · 1 · 1 (chevrons have names, P-1012 (2)) · 1 · ½ (two filled blues) · 1.

## PL-22-K5: case home
Shots: `pl-22-k5-case-home-{1440,1024,375}.png`, `k5-ready-to-file-1440.png`, `k5-details-open-1440.png`. As Case officer. The first viewport at 1440 holds only the title and Open chip, Details (closed), the Readiness, Next step and Deadline cards, and the people cards with the client questionnaire card. That is 103 words (row limit 120). Details opens with Enter, holds the IDs, release, client, team, employer line and the 483-question line, and stays open after a reload. Settled in 1.8–1.9 s.
* **§5 [M] "no … decision numbers on the main path", BIC-19 Not met, Must → QA-1120 (Gap · Major):** 25 lines in the same page's **Ready to file** and **Submission to IRCC** sections show decision numbers to the officer, for example "…each is confirmed before filing (P-242, P-411)" (`k5-ready-to-file-1440.png`; 49 `P-nnn` matches on the page). These sections were there before K5 (not K5's change), but they are on the screen scored.
* **BIC-14 Not met, Must (§2.10) → QA-1121:** 18 icon-only "Actions for <person or document>" menu buttons have no tooltip.
* **BIC-19 type sizes (counted once app-wide under P-1012 (1), QA-1123; not a Must here):** 7 type sizes (11, 12, 13, 14, 16, 18, 24). 13 px is on 987 text elements (for example `case-overview.tsx:31-33` `text-[13px]`), and 11 px is on the chips.
* **UXL-07 Not met** (Should) **→ QA-1129:** a phone number shows as one block, "4165550100" · **UXL-09 Not met** (Should) **→ QA-1122:** at 375 "Ready to file" is 32 px and "Next" is 36 px · BIC-11 Partly (Should): the Next step card names the step but has no action; the action ("Hand to Client A (simulated)", outline) sits in another card · BIC-14 also: the "What a release is" icon is a 14×14 target · BIC-08 Met (people cards with roles) · BIC-18 Met · BIC-20 Met (axe 0; Details by keyboard) · UXL-11 Met (cards stack at 375).
* **Journey 8.5** (8 before P-1012; type sizes no longer marked down here): 1 · ½ (the next step has no action in its card) · ½ (decision numbers and long jargon lines in Ready to file) · 1 · 1 · 1 · ½ (tooltips missing; 14 px target) · 1 · 1 · 1.

## ADOPT-05: staff navigation shell
Shots: `adopt-05-…-{1440,1024,375}.png`. As the Owner on `/platform/team`. The sidebar has four groups: Work (7), Clients and cases (3), Firm settings (17) and My account (8). The Demo group is separate. The crumb reads "Firm settings › Team" and ends at the h1. There is one primary ("Invite people") in the scaffold's actions slot. Type sizes 12/14/24. Settled in 275 ms.
* **UXL-06 Not met** (Should) **→ QA-1128:** "Firm settings" holds 17 equal entries (Connections … Templates), over the ~7 limit with no sub-grouping or "More".
* **UXL-09 Not met** (Should) **→ QA-1122:** at 375 "Invite people" is 36 px.
* UXL-11 Partly (Should): at 375 there is no menu button. All the groups show as wrapping link rows above the page (`adopt-05-…-375.png`), so the h1 starts about 400 px down. The rows are reachable and readable · UXL-05 Met (search, help, sign out in the header) · UXL-08 Met (Sign out set apart at the far right) · BIC-11, 19, 20 Met · §2.1 [M] path Met.
* **Journey 9:** 1 · 1 · 1 · 1 · 1 · 1 · 1 · 1 · ½ (the phone nav fills the first viewport) · ½ (17-entry group).

## Bugs (in `qa/BUGS.md`; no fixing)
QA-1120 Gap · Major (K5, decision numbers) · QA-1121 Gap · Major (K5, menus with no tooltip) · QA-1122 UX · Minor (primaries under 44 px at 375: K5, ADOPT-05, PL-16c-1) · QA-1123 Gap · Major (off-scale 13/11 px on K5, PL-16c-1, PL-16c-2, PL-17) · QA-1124 Gap · Major (PL-16c-1, error not at the field) · QA-1125 closed by P-1012 (2) · QA-1126 Gap · Minor (K4, visible "See where used" link, P-1012 (3)) · QA-1127 UX · Major (PL-17, 10 boxes on a part, 106 parts) · QA-1128 UX · Minor (UXL-06: PL-9b topics, ADOPT-05 Firm settings) · QA-1129 UX · Minor (K5, unchunked phone).

## Not tested
* A **headed** walk (this cloud copy has no display). The walks are scripted headless browser steps, using only what a person sees.
* Dark theme. The fr-CA locale (none of these screens is bilingual, except PL-8's maintenance banner). PL-8's Not working and maintenance states (the row's own check covers them).
* A real screen reader. An intended user's unaided walk (D17 and D20 stay with the founder).

## Questions for the Lead
Answered by P-1012 (Lead 7, 13 Dec). The rescoring is above. No question is open.

## Suggestions
* Show client-wording errors at the field, as the forms do (QA-1124). *Needed for the proof* · Capability.
* Group the help-centre topics and Firm settings, and add a menu button for the phone nav. *Later* · Scaffolding.
