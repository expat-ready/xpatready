**What and why.** R1.107 (Pathway assessment AS-2: five provincial streams, client copy), part **AS-2d2**, following AS-2d1 (expat-ready/xpatready#4568). It adds the last two of the five streams (P-831). Each is an assessment-only release (P-650 (2)), and every gate quotes its official page:
* **Alberta: Opportunity Stream (AAIP)**: 7 gates (work permit, not living or working in another province, language for TEER 0-3 and for TEER 4-5, education, work experience (one of two), job offer). The page publishes no points grid, so there is no points gate.
* **Manitoba: Skilled Worker Overseas (MPNP)**: 4 gates (a connection to Manitoba (one of three), at least 60 points, language for TEER 4-5, and the six months for a temporary foreign worker). The points total is an answered fact, the consultant's count, labelled **Sample** until AS-2e, as for Saskatchewan. **With no connection to Manitoba, the result is Not eligible whatever the points total**: the connection is its own gate, so 100 points cannot make up for it ("regardless of your points total", quoted on the points gate).

**What changes** (data and one check only; no migration, schema, API code or screen):
* `samples/provincial-streams/ab.json`, `mb.json`, in AS-2d1's format. The pattern loader (`tests/runtime/setup_provincial_streams.ts`) and `j_107` pick them up unchanged.
* `tests/check_as2d2_pnp_cited.ts`: the new check.

**Where each value comes from (AGENTS rule 4, P-170).** Every quote is word for word from `product/screens/AS-2/sources-2026-11-25.md`, sections 3 (Alberta) and 5 (Manitoba), which were read at source on **25 Nov 2026**. Each gate carries its page, section, quote and that date. On 3 Dec I checked the live pages again:
* **Alberta** (https://www.alberta.ca/aaip-alberta-opportunity-stream-eligibility): all 8 quoted lines are still there word for word.
* **Manitoba** (https://immigratemanitoba.com/mpnp/skilled-worker/swo/eligibility/): the site refused the automated read (HTTP 403). So 25 Nov stays the date read, and it was not re-confirmed today.

Fact wording, and how a gate's words become a rule, is Sample (no immigration expert is booked, P-541). Legal reading: **Unconfirmed: no counsel**.

**Checks** (on this lane's isolated copies, never :4400; live AI off; US$0):
* `tests/check_as2d2_pnp_cited.ts`: **62/62, exit 0**, on a fresh copy (`isolated.sh runtime_as2d2 4439`).
* `tests/journeys/j_107.ts`: **22/23, exit 1**, on a fresh copy (`isolated.sh j107 4477`).
  * **W1, W2 and W3 pass for Alberta and Manitoba**, and for Ontario, BC and Saskatchewan. W4 passes.
  * The only red line is W5 (the client copy). It belongs to other parts (FO-15a/b, AS-2c, AS-2cs) and is red on main as well.
* `graph.mjs --check`: exit 0. `count-any.mjs`: 415 → 415. `module-cards.py pr`: PASS (no module touched).
* `run-suites.sh --changed` selects the samples folder's whole set, so per `/next` §4 only the suites of the touched files ran here (the two above). The PR's own check runs the rest.

**Done when** (from the brief; each line with its test):
* `tests/check_as2d2_pnp_cited.ts` passes, with a pass and a fail per rule for AB and MB:
  * Q (cited word for word). Fail: one word changed, another province's page, a page off alberta.ca or immigratemanitoba.com, another row's section, no date.
  * V (every number stated by its own quote; Manitoba's "six" is in words). Fail: 13 months, TEER bound 6, pass mark 67.
  * S (Manitoba's total is Sample). Fail: the label removed.
  * F (facts listed and read; shared facts keep AS-2d1's words). Fail: a fact left off.
  * G (each of the 11 gates on its own). Pass: another answer the quote allows. Fail: one answer changed fails that gate alone, with its quote.
  * R (connection beats points). Pass: no connection with 100 points gives Not eligible on `mb.connection`, with points met. Fail: a connection with 59 points gives Not eligible on `mb.points`.
  * P (worked profiles). Likely eligible; Not eligible on its one gate; one answer left out gives Possibly eligible.
  * A (through the routes). Loaded and released with page, section, quote and date. `listAssessable()` lists both. Open a case gives 409.
* Every rule carries its page, quote and date: Q, and A on the released snapshot.
* Journey `j_107` W1-W3 pass for AB and MB: see Checks.
* ci is green: this PR's checks.

Mutation: mb.points set to 65 in mb.json -> check_as2d2_pnp_cited fails "V pass (mb)" (65 is stated by no words of its quote) and "G pass (mb.points)"; the points total added to mb.connection as a fourth way to connect (`gte 60`) -> fails "V pass (mb)", "G fail (mb.connection)", "R pass" (no connection with 100 points) and "P fail (mb)"; both exit non-zero

No "Completes:" line: R1.107 still needs FO-15a/b, AS-2c and AS-2cs (W5).

Stop after 3 tries on the same test, then ask the tech lead.

Docs read: none (no new library API).

Card unchanged: no module file touched (samples and tests only).

Checks changed: one new check (`check_as2d2_pnp_cited.ts`). No suite left the run.

**Explainer**
What changed: Alberta's Opportunity Stream and Manitoba's Skilled Worker Overseas can now be assessed. Each says eligible or not, and names the rule and the province's own words behind it.
Why: R1.107's "each stream says eligible or not with its cited rule" (AG-3-19, P-831). With this part, all five streams are in.
What could break: nothing existing. The two files are new, and the loader and `j_107` already read every file in the folder.

**Said plainly (never silently):**
1. **Not loaded as gates.** Requirements on the same pages that the sources file does not quote stay out until they are read and quoted. For Alberta, that is the Table 1 ineligible occupations, licensing, the education credential assessment, the age of the language test, and the extra rules for post-graduation permit holders. For Manitoba, it is the language level for TEER 0-3, if any. Each file's `about` says so. A Likely eligible therefore rests only on the quoted rules.
2. **Manitoba's connection and the six months.** The six-months rule reads "if you were a temporary foreign worker". It is written as its own gate: met when the Manitoba experience was not as a temporary foreign worker, or when the person has at least 6 consecutive months. **Unconfirmed: no counsel.**
3. **Alberta's language "for each English language skill"** is read as the lowest CLB of the four abilities (the shared `person.pnp_clb_lowest`, Sample wording).

**Question for the tech lead:** loading the five streams with Reset to the six on the demo (Question 1 on #4568) is outside this brief, whose touch is only ab.json, mb.json and the check. I recommend a separate small row now that all five files exist.

**Before and after:** there is no new screen. The two streams appear as releases under Provincial nominees once the loader runs. **Cost:** US$0; live AI off.

Duplicate check: searched BACKLOG*.md (AS-2d2 row only), open PRs (AS-2d2, Alberta, Manitoba: only the qa report #4602, which lists AS-2d2 as missing), `main`'s code (`samples/provincial-streams/` holds on, bc, sk only) and qa/BUGS.md: none. Lead 6 read origin/main c2ed00c1e at 11:42 IST.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJsQfYX23DqK7f1BFMc
