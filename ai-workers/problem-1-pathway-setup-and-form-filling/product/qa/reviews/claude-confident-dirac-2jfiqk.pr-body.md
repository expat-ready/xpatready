Title: qa: after-merge #6350 (R1.5 PF-4bp-su) — step-up passes 14/14 twice locally; staging walk blocked (not deployed, host refused, no credential)

## Explainer
qa after-merge of #6350 ("Confirm it's you" → Sign in again through the active identity port: password then code on Cognito), for Lead 98 on the founder's "go" (21:33 IST). Main e4de18e57. Records only. Live AI off, US$0.

* **Local, main e4de18e57:** `tests/check_pf4bp_su_step_up_browser.ts` gave **14/14 on each of two fresh isolated copies** (:4471, :4472), with the answers Cognito would give. PASS: the password-then-code form in the dialog with the email fixed; a wrong password and a wrong code are refused in words; the waiting change is sent once after the asker's own sign-in; Browser Back and Cancel drop it unsent; another person signing in through the dialog never sends it.
* **Staging (S1-S8): FAIL (not walked).** #6350 is not deployed: the last deploy is run 48483814552 on a3ab8d05c0 (06:00 UTC), before the merge at 14:26 UTC. This container's proxy refuses app.staging.lab.expatready.com (403). qa has no staging staff sign-in. #6349 is open and queued, so the passkey steps (browser prompt; first API call not refused as "for another application") wait for its merge and deploy.
* R1.5 stays Partial, 4 of 5 clauses (c3, QA-1059). No bug is new. `qa/clauses.tsv` is unchanged.

Report: `product/qa/reports/2026-12-10-after-merge-6350-R1.5-step-up.md`. Row note: `product/qa/CAPABILITIES.md` R1.5.

Done when: each walk step has a PASS or FAIL line with its evidence in the qa report (S1-S8, staging and local columns), and the report's checks pass in this PR.
Duplicate check: read origin/main e4de18e57 at 21:33 IST; no other qa report for #6350 in `qa/reports/`, no open qa PR for PF-4bp-su.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJoJBztiwppawbQ5vie
