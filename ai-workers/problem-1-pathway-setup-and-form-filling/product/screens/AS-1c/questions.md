# AS-1c: questions for the tech lead (Lead 17), 4 Dec 2026

AS-1c is "data only" in BACKLOG. Today's pages (sources-2026-12-04.md) show that the Express Entry grids **cannot be
written in the grid language AS-1g and AS-1s give**. Writing them anyway would mean inventing values or dropping rules,
which P-502 and AGENTS rule 4 forbid. This PR builds only what is ruled and needs no new grid language: Lead 17's
pass-mark rule (below 67 is Not eligible). It holds the grids for these questions.

## Question 1. The grid language: extend it in a part before AS-1c's data? (recommendation: yes, one engine part)
What the pages need, and why AS-1g/AS-1s cannot say it today:
1. **"With spouse" in the principal's own points.** Every CRS core table has a "with spouse" and a "without spouse" column. A band reads only its factor's facts (at most 4), and "with spouse" is worked out inside `scores.ts` (`withSpouse`). No band can read it.
2. **A shared cap over several items.** Examples: FSW adaptability (10 across the principal's **and the spouse's** items), CRS second language (22 or 24 across four abilities, 6 each), and skill transferability (each group 50, all groups 100). A factor is one-of bands with a cap of its own; no cap spans factors or roles.
3. **"CLB 9+ on all four abilities" with an education or experience fact.** That is 5 or more facts, past the limit of 4 per factor (`library-score-grids.ts` Factor), and needs "one or more under 9" (an "or" bands cannot hold).
4. **CRS Labour Market Integration (new 3 Nov 2026):** Canadian work experience *or* a high-wage job offer, "not both". Its high-wage tiers depend on median wages, which no IRCC page in our sources gives. So they are answered facts (the consultant's count, wording Sample), as Saskatchewan's points total is (AS-2d1).

**Recommendation:** a new engine part before AS-1c (**AS-1x**, about 300 lines: `engine/score-grids.ts` file shape, `api/src/library-score-grids.ts` validator, `engine/eligibility/scores.ts`, its own check). It would add:
(a) grid inputs the engine works out: `grid.with_spouse` and "lowest CLB of a named group of language facts";
(b) **items**: a factor whose points are the sum of its matching items, capped at its maximum, with items allowed to read the spouse's facts;
(c) a **cap group**: factors that share one maximum (skill transferability's 100).
AS-1c then stays data only, as its row says. The other way, AS-1c doing all of this, is a 1,500-line PR that mixes engine and data and breaks the row's "1 data PR".

## Question 2. Word-for-word quotes (recommendation: one read in a browser on the Mac)
canada.ca refuses the cloud container's downloads. The web-fetch tool condenses row wording and caps quotes at 125 characters. AGENTS rule 4 / P-170 need the quote to hold the value word for word. **Recommendation:** the evidence lane, or the Lead on the Mac, reads the three pages in a browser and replaces the condensed rows in `sources-2026-12-04.md` with the page's own row text (as AS-2's sources were read, 25 Nov). AS-1c's test then checks every grid value against that file, as AS-2d1's test does.

## Question 3. FSW education points (recommendation: read the ECA page in the same browser read)
The FSW page gives "Education (maximum 25 points)" with no table; it links to the Educational Credential Assessment page. Until that page is read, the FSW education factor is Sample. FSW's total then cannot be cited, and the row's "three worked profiles … expected FSW total" waits on it.

## Question 4 (from #4747, still open). The port adapter fills `scores` (recommendation: in AS-1x or a one-file part)
`api/src/configurator/eligibility.door.ts` still answers `scores: []` and its outcome from the gates alone. j_106 W2 and W3 read the scores through the door, so they cannot pass until the door calls `withScores`. That change also brings in Lead 17's below-67 rule, the scores' facts in `requiredFacts`, and spouse facts as `{role: "spouse", key}`.
