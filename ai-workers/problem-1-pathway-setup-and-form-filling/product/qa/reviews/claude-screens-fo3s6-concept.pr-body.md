Records only (design, P-931): no migration, no shared contract changed in this branch.

**What and why.** R1.43 two-way calendar sync (Google or Outlook), Track T (P-931, Lead 38's brief). Everything for R1.43 is merged except one thing: off a local copy no calendar adapter is bound (`calendar/adapter.ts` returns `NOT_BOUND`), so nobody on staging can connect a real Google calendar and J-43 cannot be walked outside a local copy. This branch holds the design for that last part only, a proposed row FO-3s6: bind Google (FO-3s2) on every server that has the Google client pair and the key ring, and give a permission unticked on Google's page its own notice. No app code (P-931); no PR into the queue tonight.

**Change.** All under `ai-workers/problem-1-pathway-setup-and-form-filling/product/screens/FO-3s6/`:
* `concept-draft.md`: what is merged (FO-3s1, FO-3s2 #4985, FO-3s4/3s5 #5322) and not redone; the gap; BR-1..BR-5; copy; contract; tests; three questions for the tech lead.
* `design/states.html`: the six states of My account → Calendar on a deployed server, the new one marked (Sample data).
* `challenge.md`: the fresh challenger's verdict (a separate context that did not draft the concept).
* `brief.md`: the build brief, passing `brief-check.sh --brief` (exit 0): row text, touch list, Done when (each with its test), stop after 3 tries.

**Duplicate check:** read origin/main 2a48711c3 at 15:46 IST; searched BACKLOG.md (FO-3s*, R1.43), history/BACKLOG-done-*.md, the 42 open PRs' titles and file lists (gh api REST), main's code (calendar/, platform/oauth/, features/), qa/BUGS.md; none. #5322 (FO-3s4/3s5) and #4985 (FO-3s2) are merged; FO-3s45-n and PF-19gg stay their own rows.

**Done when** (this branch, records only):
1. `brief-check.sh --brief` on the brief block exits 0 (run: exit 0).
2. `challenge.md` exists from a fresh context, with a verdict, and every Blocker and Major is answered in the concept or listed for the Lead response.
3. The branch is pushed and this body passes `pr-body-check.py`.
Stop after 3 tries on any of them and ask the tech lead.

**Mutation:** none (records only). **Explainer:** none (no screen built). **Docs read:** none (no new library API).

**On the demo:** nothing changes (design only). The board opens as a file: `screens/FO-3s6/design/states.html`.

**Cost:** US$0. **Context share:** about 25% of 400k.

**Questions** (for the tech lead, recommendation first; also in the concept §7):
1. Google's Testing mode ends refresh tokens after 7 days, so staging connections go "Needs reconnecting" weekly. Recommendation: accept on staging; production needs the consent screen published and verified (with PF-19mc's Gmail verification) before real firms connect.
2. Production has no Google client yet. Recommendation: the row binds wherever the pair is set; production's pair is a founder step (P-580), not a merge blocker.
3. Staging's Google client must list `<staging URL>/api/public/calendar/callback`. Recommendation: the founder adds it before the manual J-43 proof; no code waits on it.

**Hand-over:** see the last line of this file.
