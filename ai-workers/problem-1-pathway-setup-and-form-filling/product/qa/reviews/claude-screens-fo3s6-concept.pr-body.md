Records only (design, P-931): no migration, no shared contract changed in this branch.

**What and why.** R1.43 two-way calendar sync (Google or Outlook), Track T (P-931, Lead 38's brief). Everything for R1.43 is merged except one thing: off a local copy no calendar adapter is bound (`calendar/adapter.ts` returns `NOT_BOUND`), so nobody on staging can connect a real Google calendar and J-43 cannot be walked outside a local copy. This branch holds the design for that last part only, a proposed row FO-3s6: bind Google (FO-3s2) on every server that has the Google client pair and the key ring, and give a permission unticked on Google's page its own notice. No app code (P-931); no PR into the queue tonight.

**Change.** All under `ai-workers/problem-1-pathway-setup-and-form-filling/product/screens/FO-3s6/`:
* `concept-draft.md`: what is merged (FO-3s1, FO-3s2 #4985, FO-3s4/3s5 #5322) and not redone; the gap; BR-1..BR-5; copy; contract; tests; three questions for the tech lead.
* `design/states.html`: the six states of My account → Calendar on a deployed server, the new one marked (Sample data).
* `challenge.md`: the fresh challenger's verdict, **Build after these changes** (a separate context that did not draft the concept). Blocker B1 (verified: nothing in `deploy/` sets `STUDIO_PUBLIC_URL`, so staging would send Google a localhost return address) is fixed in the concept: the redirect uses `publicOrigin()` and stays unbound without an https address. M1 (a merged test asserts the old refusal code) and M2 (the partial-grant notice is Not built, not proof) and m1-m3 are applied. Lead response left for Lead 39.
* `brief.md`: the build brief, passing `brief-check.sh --brief` (exit 0): row text, touch list, Done when (each with its test), stop after 3 tries.

**Duplicate check:** read origin/main 2a48711c3 at 15:46 IST; searched BACKLOG.md (FO-3s*, R1.43), history/BACKLOG-done-*.md, the 42 open PRs' titles and file lists (gh api REST), main's code (calendar/, platform/oauth/, features/), qa/BUGS.md; none. #5322 (FO-3s4/3s5) and #4985 (FO-3s2) are merged; FO-3s45-n and PF-19gg stay their own rows.

**Done when** (this branch, records only):
1. `brief-check.sh --brief` on the brief block exits 0 (run: exit 0).
2. `challenge.md` exists from a fresh context, with a verdict, and every Blocker and Major is answered in the concept or listed for the Lead response.
3. The branch is pushed and this body passes `pr-body-check.py`.
Stop after 3 tries on any of them and ask the tech lead.

**Mutation:** none (records only). **Explainer:** none (no screen built). **Docs read:** none (no new library API).

**On the demo:** nothing changes (design only). The board opens as a file: `screens/FO-3s6/design/states.html`.

**Cost:** US$0. **Context share:** about 30% of 400k.

**Questions** (for the tech lead, recommendation first; also in the concept §7):
1. Google's Testing mode ends refresh tokens after 7 days, so staging connections go "Needs reconnecting" weekly. Recommendation: accept on staging; production needs the consent screen published and verified (with PF-19mc's Gmail verification) before real firms connect.
2. Staging has no `STUDIO_PUBLIC_URL` (challenge B1) and Google's client must list `<staging https address>/api/public/calendar/callback`. Recommendation: one CDK line in `deploy/cdk/lib/service.ts` (pipeline file: the founder merges) and the founder adds the address on Google's client (P-580); only the manual J-43 proof waits, not the merge.
3. Production's Google pair. Recommendation: set it after PF-19gg (shared Google grant) merges and the consent screen is verified; no code waits.

**Hand-over:** see the last line of this file.
Hand-over (15:49 IST, cloud screens lane, Track T P-931): FO-3s6 concept draft + fresh challenge (Build after these changes, fixes applied) + build brief (brief-check exit 0) pushed on claude/screens-fo3s6-concept; no PR opened (design only). Next: Lead 39 writes the Lead response in screens/FO-3s6/challenge.md, approves the concept (P-223 (4)), adds row FO-3s6 to BACKLOG.md from brief.md, answers Q1-Q3, and starts a lane with the brief; the Lead session was not reachable from this cloud lane, so nothing was sent to it.
