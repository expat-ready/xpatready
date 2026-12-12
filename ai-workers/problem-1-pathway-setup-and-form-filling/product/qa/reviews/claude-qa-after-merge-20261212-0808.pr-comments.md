<!-- qa after-merge 12 Dec 08:08 UTC (branch claude/qa-after-merge-20261212-0808, PR #6591): steps for the Lead, since a lane's ready / label / PR edit is refused by hook P-911. -->

1. Retitle #6591 "qa: after-merge 12 Dec — #6513 PL-16c PASS, no new bug (main 5f4f8d899)", replace its body with `qa/reviews/claude-qa-after-merge-20261212-0808.pr-body.md`, mark ready for review, label `review: approved` (records: report, the deleted `qa/built/PL-16c.md`, this file and the body; plus one new passing qa check `tests/qa/probe_pl16c_panel.ts`; no app code).
2. Stale after-merge PR #6368 (not updated since 11 Dec 05:52 UTC): recommend closing it; #6537, #6558 and #6591 cover main past it.
3. Question for the tech lead (also posted on #6591): no `qa/CAPABILITIES.md` row covers client wording or the country pick lists (PL-16, PL-16c). Add one?
