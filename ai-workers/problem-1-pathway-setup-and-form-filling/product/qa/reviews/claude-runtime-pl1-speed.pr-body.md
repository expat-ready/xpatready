Title: runtime qa proof: PL-1 follow-up — the fresh reviewer's review and person-like walk on the record

Capabilities: R1.80 (case side; PL-1, CR-346)

## Explainer
What changed: records only. `product/screens/PL-1/review.md` (the fresh reviewer's Approve of 70d0981fad, the head #6435 merged) and one clause in the PL-1 line of `product/qa/CAPABILITIES.md` naming the reviewer's person-like walk (its Nit 1).
Why: #6435 was in Mergify's queue when the review landed; a push then would have reset the queue (B193), so these waited for the merge.
What could break: nothing; no app code.

## Done when
- The review is in the tree and the PL-1 line names the walk: yes.

## Checks and results
The reviewer's own run on isolated copy rv_pl1 (port 4472, never :4400): `tests/check_pl1_case_page_speed_browser.ts` 13/13, exit 0, Overview median 731 ms, all calls 1650 ms; walk: no skeleton left 2 s after opening, after scrolling or after two reloads, no page error.

Duplicate check: #6435 merged the verdict line; nothing else open for PL-1.
Docs read: none.
Cards: unchanged: no app code.
Cost: US$0.

## Deviations, said
- A builder edits `qa/CAPABILITIES.md` again (the PL-1 line the tech lead asked this lane for in #6435).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJo6Cvqfkb6PQqzHYDv
