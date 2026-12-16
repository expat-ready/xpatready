Title: screens: CP9-C — record the tech lead's answers to §7 and the approval line in the concept (records only)

Records only: one file's text, no app code.

## Explainer
What changed: `screens/CP-9-employer-portal/concept.md` now records the tech lead's answers to its five questions (§7) and the approval line under "## Approval", word for word from Lead 68's comment 7514835271 on #6001. Nothing else in the concept changes.
Why: the tech lead approved concept r2 and asked for this one follow-up so the concept itself shows it is approved (P-223 (4)).
What could break: nothing; text only.

## Done when; stop after 3 tries on any failing step
Done when: concept.md §7 carries each of Q1-Q5's answers and "## Approval" carries the tech lead's line; the diff touches only those six lines. No fresh reviewer: the tech lead's comment 7514835271 is the approval and says none is needed.

Duplicate check: searched open PRs for CP9-C and the concept file; none (#6006 is the Lead's rows PR, a different file).

## Checks
Records only: no suite selected. `pr-body-check.py` exit 0. Cost: US$0; live AI off.
Docs read: none (no new library API).
