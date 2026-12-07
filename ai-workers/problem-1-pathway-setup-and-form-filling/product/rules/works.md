# When a capability counts as Works — word for word from RULES.md as of P-612 (15 Nov), moved by G-3 (P-611, P-615; nothing cut, P-188)

The rule register is `RULES.md`; this file holds the long text its rows came from. The whole page as it was: `history/RULES-2026-11-15-1415-before-register.md`.

## When a capability counts as Works
* Its pack is green on `main`'s head on GitHub's runners, on the data its verdict counts on (the six or the configured checkpoint, P-322), with the run id in qa's row (P-339); an independent re-run confirms it (P-290); qa's verdict decides, given by a fresh Opus reader that ran nothing (P-303, P-432).
* Gate A: qa walks it by screens to the next capability's first step (P-348 (3)). Gate B: CI fails a PR that names a capability with an open Major or Critical unless it fixes that bug (P-317); never drop a capability id to pass it (P-330 (7)).
* Adobe Validate proves Paper PDF copies only (C7.2, C10.2); a capability with no PDF, like the Online answer sheet (C7.3), is never held on it (P-442). Pipeline (P-446): (4a) suite-selection fix now (warm C7.8 lane after #1450); the `/next pipeline` lane from 22:30 IST tonight, first rows (3) auto-dispatch and (4b) gate unit test, both after the 29. Product rulings since P-440: P-441 (C6.16 Resend after a staff re-address), P-442, P-443 (C6.16: Client A may take back a firm-sent link before the adult accepts; kept as built), P-444 (QA-375 upheld Major: C6.17 must add document lines on the new stage).
* An open Major or Critical keeps it Partial (P-305 (3)). A run with no pack, no server or only the fixture is **Not tested**, never green (P-405). A WAIT or HELD line is never green (P-334 (6)).
* Cloud lanes cannot dispatch Actions (403): they ask, and the Lead dispatches `nightly.yml` for their row (P-439). Live AI tokens or write tokens are never widened for lanes (P-312, P-387).

## Rows moved word for word from RULES.md (29 Nov, Lead 16: RULES.md at its 24 KB wall)
| ID | Rule | Enforced by | As of |
|---|---|---|---|
| P-317 | Gate B: CI fails a PR naming a capability with an open Major or Critical unless it fixes it; never drop a capability id (P-330 (7)). | CI: ci.yml gate B (gate-b.mjs) | P-612 |

## Register rows moved from RULES.md (D4, 7 Dec 2026)
Whole rows, word for word, as they stood on RULES.md (as of P-937); each ID is named by its section's index row on RULES.md (IDX-42).

| ID | Rule | Enforced by | As of |
|---|---|---|---|
| P-339 | Word for word in `rules/tech-lead.md` › P-339 line (moved 27 Nov). | CI: ci.yml gate B (part) | 27 Nov |
| P-348c | Gate A: qa walks the capability by screens to the next one's first step. | prose (qa skill) | P-612 |
| P-317 | Word for word in `rules/works.md` › P-317 line (moved 29 Nov, size wall). | CI: ci.yml gate B (gate-b.mjs) | P-612 |
| P-442 | Adobe Validate proves Paper PDF copies only; a capability with no PDF is never held on it. | prose | P-612 |
| P-305 | An open Major or Critical keeps a capability Partial. | CI: ci.yml gate B (part) | P-612 |
| P-405 | A run with no pack, no server or only the fixture is Not tested; a WAIT or HELD line is never green (P-334 (6)). | prose (qa skill) | P-612 |
| P-439 | Retired 29 Nov (LR-155 R15): overruled by comment-run.yml lines 1-3, cloud lanes start runs by comment. | prose | P-612 |
| P-312a | Live AI tokens and write tokens are never widened for lanes (P-387). | CI: check-write-token.sh (part) | P-612 |
