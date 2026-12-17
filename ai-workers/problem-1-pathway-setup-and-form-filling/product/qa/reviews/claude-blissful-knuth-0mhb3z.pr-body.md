Title: records: STAGING-PERSONAS — one page of the staging personas and how each signs in (founder urgent, 17 Dec)

Records only: one new file, `product/design/staging-personas-2026-12-17.md`, plus this body. No app code, no BACKLOG.md edit (P-314), no RULES.md, STATE.md or DECISIONS.md edit. No migration. No pipeline file.

## Explainer
The founder must show the app on staging today and holds no staging credentials: every staging user was made by workflows. This page, built from the repository and the workflows' own runs only, names each persona (firm Owner on sample-firm, Case officer, second-firm "wall" Owner on sample-demo, three content staff), its firm, role, sign-in email and main screens, how to sign in (email, password, 6-digit authenticator code), and where the values are kept (Secrets Manager `xr/staging/SMOKE_STAFF_TOTP` and `xr/staging/CONTENT_STAFF`, ca-central-1) with numbered AWS console clicks to read them and add each key to a phone app. It also says plainly: no client can sign in on staging yet (Cognito client sign-in not set up); the golden family case is not on staging and no workflow loads it (walk run 49939590050; reset run 49305975887 failed on all five streams with 401); sign-up email does not arrive (lane STAGING-SIGNUP-EMAIL). The same page is a private claude.ai artifact sent to the Lead: https://claude.ai/artifact/PLinfnaeYNRMoygBRoQk6N

## Done when
* The page carries every fact with its file:line on main 509a198a8c or a run id; the artifact link is sent to the current Lead.
* `grep -nE '"password"\s*:\s*"[^"]+"|password[=:]\s*\S{6,}|\b[A-Z2-7]{16,}\b|\b[0-9]{6}\b'` on the page exits 1 (no password, key or code shaped value).
* `pr-body-check.py` exits 0.
* Stop after 3 tries on any refused step, then "Question for the tech lead" on the PR.

Mutation: records only, no code to mutate.
Size: one records file, about 120 lines.
Docs read: none (no new library API).

Duplicate check: searched BACKLOG.md, open PRs and main for STAGING-PERSONAS at 07:21 IST (brief) and again here; none. `product/design/sample-estate-2026-12.md` §1b inventories staging data but gives no sign-in guide.

## Questions for the tech lead
Question for the tech lead: (1) no run loads the golden family case on staging; a new row is needed if the founder wants Film 1's data there (recommended: after the staging reset's provincial streams stop failing with 401 "Simulated people work only on a local copy", run 49305975887). (2) No BACKLOG row or PR named STAGING-SIGNUP-EMAIL was found at writing; branch `claude/runtime-signupmail` exists.

## Hand-over
Nothing is in flight but this PR. Next step: the founder reads the secrets in AWS (page §3) and signs in.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJo5EPZZYmpL5VnGnba
