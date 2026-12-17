Title: records: ONEPAGER-V52 — Solution 1 requirements v5.2, the team requirements edition

No migration; no shared contract changed (records only: one new reference page and this body).

## Explainer
What changed: a new file, `product/reference/1-requirements-and-workflow/solution-1-one-pager-v5.2-2026-12-17.html`. It is the Solution 1 one-pager in v4.3's layout and format, written as the partner team's requirements for development. Every stage and step card opens with a **Requirement** section with plain requirement IDs (C numbers). Where the requirement refines v4.3's description in that card, it says how. One **Not in scope** list names what the edition leaves out. The page has no build, status, test, lab or date wording.
Why: the founder's ask via the Founder desk (17 Dec, 06:4x IST): v5.1 goes to the partner team as their requirements, so it needs a requirements edition. Then, typed in this session: "remove all the mention of the release one build and December date … It should come out as a requirement document"; where the code differs from the document, the document follows the code; otherwise reverse-engineer the requirement in the same format.
What could break: nothing. v4.3 and v5.1 (#7493, in the merge queue) are not touched; this branch starts from origin/main 509a198a8c and builds from v4.3 directly.

## What and why
Built from v4.3 plus the same source mapping as v5.1: `qa/CAPABILITIES.md`, the code on main, and decision rows. Here the result is written as requirements, not status.
* **Removed:** every built / not built / partial / ahead / Works / qa / tested / measured / golden-journey / staging / production wording, all status badges and capability status marks, every mention of Release 1, the lab, the build, lanes, the Lead, the desk, PRs, main, CAPABILITIES.md, P-numbers and December dates. Also removed: v4.3's "Not built yet in today's code" notes and "Build gap" rows. They are now "Requirement on the team's design" lines.
* **Kept:** C numbers as plain requirement IDs. R1 numbers are dropped, because their prefix names Release 1. The platform requirements ("Around the process") are listed by area with no ID.
* **"Changes from v4.3":** kept as design changes (section · v4.3 said · this edition requires · why, in plain words), with no status column.
* **"Not in scope":** one plain list of 10 items, with no hint of whether anything was attempted.
* **Evidence:** becomes "Acceptance evidence": what must be shown before each part is accepted, plus the changes to the team's requirements (AG-07, SA-06 SA6-D18, SA-1B-27, SA-1B-7, SA-1B-38, SA-1B-35/28, Doc-1 §5.4).
* **Diagram library:** the inline bpmn-js 18.16.0 viewer code contained the JavaScript word `prototype` 353 times. It now loads the byte-identical file (checked against npm's `bpmn-js-18.16.0.tgz`) from jsDelivr, pinned to the version, with a sha384 integrity hash. The diagrams need a network connection to draw; the List view and every card work without one.

## Plan
1. Build v5.2 from v4.3 with requirement sections. Done.
2. Founder's grep, names check, check-docs, then 360 px and 1280 px in a headless browser. Done.
3. Push; make a new private claude.ai artifact.

Duplicate check: searched open PRs touching the one-pagers (#7493 v5.1 only, a different file), BACKLOG for ONEPAGER (none); none.

## Done when; stop after 3 tries
Done when:
* the founder's grep finds zero hits;
* the page opens at 360 px and 1280 px with every section visible;
* the names grep returns 0;
* `bash product/tools/check-docs.sh` exits 0.

Stop after 3 tries on any step, then "Question for the tech lead".

Mutation: none (records only; no code or test changed).

## Checks
* **Founder's grep**, `grep -owE 'built|Works|qa|tested|lab|tracker|P-[0-9]+|prototype|staging|merged'` (whole words): **0 hits, exit 1**.
* **The same pattern as a plain substring:** it still matches 23 lines. Every one is "lab" inside a technical name that cannot change without breaking the page:
  * `aria-label` / `aria-labelledby` (screen-reader labels, 68);
  * the HTML `<label>` element and `optgroup label=`;
  * BPMN's `collaboration` element and `Collab_v` ids;
  * JSON keys `"label"`, which the page's script reads;
  * bpmn-js `labelTarget` in the page's script.
* **Text a reader sees:** body text, every card template, every tooltip and every diagram text, checked in the browser for built|Works|qa|tested|lab|tracker|P-n|prototype|staging|merged|Release 1|R1.|December|parked|Partial: **0 hits**. The only "2026" left is in v4.3's made-up Client A examples ("read 17 Oct 2026", "verified in Mar 2026").
* **Names:** `names-check.sh` on the page: no personal name. The NAMES_RE pattern finds 0 hits.
* **Browser:** headless Chromium at 360 px and 1280 px, with the CDN file served from the npm copy. All 17 sections are visible, all 65 diagrams drew, there is no sideways scroll and 0 page errors. Step card 9.1 opens with its Requirement section.
* **Docs:** `bash product/tools/check-docs.sh`: docs OK, exit 0.

On the demo: nothing (records).
Cost: US$0. Live AI off.
Docs read: none (no new library API; same bpmn-js 18.16.0 file, loaded from its CDN address)

## Questions
For the tech lead, with my recommendation:
1. **Four v4.3 mechanisms with no requirement row are listed as Not in scope:** a passage register, holding a failing item with its dependents, a scheduled re-read of government pages, and holding a mapping from a support request. Recommendation: keep them there, following the founder's "the document follows the code".
2. **In-browser editing of a filled form (AG-7-109)** is written as a requirement, because the founder decided it into Release 1, though it is not built yet. Recommendation: keep it.
3. **The partner team's own parts** (prospect PQR, withdrawing an application, stored signature) are written as plain requirements. Recommendation: keep them.

---
🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJrvsDDoFYtFBP7oc8a

## Review round 1 (reviewer verdict: Changes on efd5cf6c53), answered
* Important 1, the legend's "Today's code cannot do this" line: now "A requirement on the team's design; the card says what it needs."
* Important 2, the build-gap clause in card 8.5: removed.
* Important 3, card 8.2: a "Refines the description below" line now says Declared answers and confirmed document values both fill the form.
* Nits: card 4.3's failure wording now says a failing test blocks that release; 4.3's "publishing runs no test set" line is corrected; 10.1 and 10.4 got Refines lines; the 21 bare "proposed" tags and the footer's "Screens marked proposed" are gone.
* Re-checks: the whole-word grep finds 0 hits (exit 1); names 0; check-docs exit 0; 360 and 1280 px show 17 sections, no sideways scroll, 0 errors.
