# PR comments and Lead steps for claude/great-maxwell-gbowjn (PF-4ps (c), #5371)

* Lead step: close draft expat-ready/xpatready#3771 (replaced by #5327, #5333, #5371; pointer comment posted on #3771). A lane may not close a PR (P-911).
* Reviewer: Changes e72e34a34fbb3e97a7ded3ff333678fcf1f7bf15 (breaker round 1: M1, reasons of 201-300 characters → 500; reviewer's round-1 result not yet in).
* Lead step (round 2, 6 Dec 12:55 IST, new lane): sync the PR body from `qa/reviews/claude-great-maxwell-gbowjn.pr-body.md` (the GitHub body is still the concept PR's; a lane's PATCH of the body was refused here).
* Question for the tech lead: PF-4pw's reason rule allows 300 characters (`api/src/platform/client-identity/staff/service.ts:45`) but the audit line keeps 200 (`ports/audit.ts:18`), so 201-300 → 500 by the API. Recommendation: a runtime follow-up row capping the rule at 200 (the panel offers 200 since ff89d9c098). Also reviewer P1 / breaker m3: PF-4pw's refusal words "You cannot unsuspended now." need a PF-4pw wording row.
* Round 2 fixes on ff89d9c098: I1 (one POST per click), M1 panel side (200 cap, reason kept on a server error), fold arrow on Show all, m1, m4, m5, N3; each other finding answered once in the PR body ("Round 2 answers").
