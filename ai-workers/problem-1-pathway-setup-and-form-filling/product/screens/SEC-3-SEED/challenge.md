# SEC-3-SEED: challenge before building (runtime lane, 13 Dec)

**The brief:** give the smoke staff user's Sample firm the Sample cases SEC-3 reads, with a staging task modelled on
`tools/staging-wall-user.sh` that adds cases only when the firm has none.

**What the evidence says: a cases seed already exists, and it is blocked one step earlier.**

1. `studio/tools/deploy-smoke.sh` check 6b (`case_seed`, lines 264-289, STAGING-SEED part 1) runs on every staging deploy.
   It already does what the brief asks. When the smoke firm's `GET /api/runtime/cases` is empty, it opens one Sample case
   ("Sample Seedcase", client `user-P`) through the app's own `POST /api/runtime/cases`, using the idempotency key
   `staging-seed-1-<combination>`.
2. It opens nothing because staging has no released combination. The latest staging deploy before this note
   (run 49071571691, main 010f9a31e, 13 Dec 05:25Z, staging job 150946977337) printed:
   `WARN  seed: staging holds no released combination, so the smoke firm's case list stays empty (a case opens only on a released configuration; A2 on #6466 carries one) (report only, STAGING-SEED)`.
   The same run's check 8 printed: `WARN  walls: firm A has no case on staging`.
3. The app opens a case only on a released combination, so a new staging task that "adds cases" would need a released
   combination first, the same as check 6b. Opening a case without a release would mean a hand SQL insert. That goes
   around the app's own rules, and no seed in this repository does it.
4. Putting a released combination on staging is already in flight or planned elsewhere:
   * Open PR #6763 (L-PIPE11 STAGING-RESET): `tools/staging-reset.ts` step (d) loads and releases the five provincial
     streams through the app's own endpoints. Its Question 3 says it needs staging to hold the six's Provincial
     nominees program, and that is not known. Lead 3's answer: the first run by hand is `--dry-run`.
   * `product/design/sample-estate-2026-12.md` SE-5b: "the Configurator content: the Visitor visa program with
     releases 1 and 2" on staging, which extends L-PIPE11.
   * The runbook (`studio/deploy/RUNBOOK-deploy.md` §2) and the WARN both say: "A2 on #6466 carries one".
5. `load-sec3.yml` has no dry-run input. Its only input is `firms_today`. The brief's "a load-sec3 dry run" has no
   workflow form today. Short runs exist only as the script's `SEC3_RAMP`/`SEC3_STEADY` settings, and the workflow
   does not expose them.

**Duplicate check:** searched `BACKLOG*.md`, `qa/BUGS.md`, open PRs, and main's `tools/` and `deploy/RUNBOOK-deploy.md`
for "SEC-3-SEED", "STAGING-SEED", "released combination", "seed" and "staging". Found: deploy-smoke check 6b (the case
seed, already on main), #6763 (L-PIPE11 step d, the releases), and SE-5b (the planned Visitor visa release on staging).

## Question for the tech lead

SEC-3-SEED as written would duplicate check 6b, and it cannot add a case without a released combination. Which should
this row become?

* **(A, recommended) Close SEC-3-SEED as a duplicate of check 6b, and make SEC-3 wait on a release reaching staging.**
  The order: #6763 merges; the desk runs `staging-reset.ts --dry-run` and then the real run on staging (Lead 3's Q3/Q4).
  If step (d) releases a stream, the next staging deploy's check 6b opens the Sample case by itself and prints
  `PASS  seed: one Sample case opened …`. Then the desk dispatches load-sec3 (`firms_today=1`, from main, never alongside
  zap-baseline). If the dry run shows Provincial nominees is missing from staging, the release comes from SE-5b (Visitor
  visa), not from a new seed tool. Cost: none here, US$0.
* (B) Reshape SEC-3-SEED into "release one Sample combination on staging". That is SE-5b's scope, and part of L-PIPE11's.
  A third staging path would go against P-951 ("never a second staging reset path"). Not recommended.
* (C) A cases task that writes rows directly. Refused: it goes around the app's release and case rules (P-892 spirit),
  and no seed does it.

Also, for the Done when: there is no "load-sec3 dry run" today (point 5). Should the Done when read "one real dispatch",
or does a row add a `short` input to `load-sec3.yml`? That is a pipeline file, which the founder merges.

Nothing was built. Stop rule: try 0 of 3; stopped at the duplicate check (P-526).

## Ruling (Lead 5, 13 Dec 12:1x IST, relayed by Founder desk 4)

**A.** SEC-3-SEED is closed as a duplicate of deploy-smoke check 6b, and nothing is built. SEC-3's Done when now reads:
"one real load-sec3 dispatch (firms_today=1, from main, never alongside zap-baseline) after check 6b prints PASS seed: one
Sample case opened". No short input is added to `load-sec3.yml` now. The lane ends here.
