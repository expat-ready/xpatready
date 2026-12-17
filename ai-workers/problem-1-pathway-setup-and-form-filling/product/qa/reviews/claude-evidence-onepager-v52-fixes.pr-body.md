Title: records: ONEPAGER-V52 — answer the reviewer's round 1 on the v5.2 requirements page

No migration; no shared contract changed (records only: one reference page and this body).

## Explainer
What changed: `product/reference/1-requirements-and-workflow/solution-1-one-pager-v5.2-2026-12-17.html`, the Solution 1 requirements page v5.2 (merged in #7498), gets the fixes from the reviewer's round 1. Round 1 gave "Changes" on efd5cf6c53; that head merged from the queue before the fixes could be pushed, because a push would have reset the queue.
Why: the reviewer found 3 Important and 4 minor points; all are fixed here.
What could break: nothing. Only the v5.2 page text changes; v4.3 and v5.1 are not touched.

## What and why
* **Important 1:** the map legend's line "Today's code cannot do this; the evidence is in the Evidence section" now reads "A requirement on the team's design; the card says what it needs."
* **Important 2:** card 8.5's clause about "a portal screen the product cannot fill yet (build gap)" and the founder's confirmation is removed.
* **Important 3:** card 8.2 gets a "Refines the description below" line: a client's own typed answer (Declared) and a document value a person confirmed with "Confirm & use" both fill the form; an unconfirmed document value does not.
* **Minor:** card 4.3's "failures hold items" wording now says a failing answer-key test blocks that release until it is fixed. Its "publishing runs no test set for gates and grids" line now says publishing runs the signed answer-key test. Cards 10.1 and 10.4 get Refines lines matching their Not in scope items. The 21 bare "proposed" tags and the footer's "Screens marked proposed" are gone.

## Plan
1. Fix the findings in the page's generator and rebuild. Done.
2. Re-run the founder's grep, names, check-docs, then 360 px and 1280 px. Done.
3. Push; reviewer round 2 on the diff since efd5cf6c53.

Duplicate check: searched open PRs touching the one-pagers (none after #7493 and #7498 merged) and BACKLOG for ONEPAGER (none); none.

## Done when; stop after 3 tries
Done when:
* every round 1 finding is fixed, and the strings it named are counted 0 in the page;
* the founder's grep finds zero hits;
* the page opens at 360 px and 1280 px with every section visible;
* the names grep returns 0;
* `bash product/tools/check-docs.sh` exits 0.

Stop after 3 tries on any step, then "Question for the tech lead".

Mutation: none (records only; no code or test changed).

## Checks
* **Round 1 strings, counted in the page:** "Today&#x27;s code" 0, "build gap" 0, "failures hold items" 0, "A failure holds" 0, "today publishing" 0, bare "proposed" tags 0, "Not built yet" 0, "Evidence section" 0, "Screens marked proposed" 0. "Refines the description below" now appears 19 times.
* **Founder's grep**, `grep -owE 'built|Works|qa|tested|lab|tracker|P-[0-9]+|prototype|staging|merged'` (whole words): **0 hits, exit 1**. Release 1, R1., December, parked and Partial: 0.
* **Names:** `names-check.sh` on the page: no personal name.
* **Browser:** headless Chromium at 360 px and 1280 px. All 17 sections are visible, all 65 diagrams drew, there is no sideways scroll and 0 page errors. Text a reader sees has no banned word. The only "2026" left is in v4.3's made-up Client A example dates.
* **Docs:** `bash product/tools/check-docs.sh`: docs OK, exit 0.

On the demo: nothing (records).
Cost: US$0. Live AI off.
Docs read: none (no new library API)

---
🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJrvsDDoFYtFBP7oc8a
