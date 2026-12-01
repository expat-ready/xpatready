**What and why.** Shaping lane S1 (P-872), records PR 3: staff-console batch 2 (R1.115, R1.117, R1.120). Only `product/BACKLOG.md` changes: three rows after Q-c411-ckpt, plus "map row N" taken out of the Source cells of the S1 rows already on main (PF-116, PF-119, PF-121), because trace `--check` fails that item. Each row still names its map row in its What text. Main ed969dc37 is merged in (no conflict).

**Checks and results**
- `task-spec.py` PF-115, PF-117 and PF-120 → exit 0 each. Every team id carries a hash from `trace-requirements.py --cite`.
- `trace-requirements.py --check`, run as CI runs it (main's history files next to the base) → 0 fails.
- `check-docs.sh` → exit 0. The ids grep to nothing on main or in open PRs.

**PF-115 (R1.115): the platform settings registry for the security settings.** Global, typed and versioned. The Owner changes or reverts a setting with a step-up (SA-7-10); a firm never can. Keys: `staff.approved_email_domains`, and `staff.auto_logout` (PF-116's policy).
- Duplicate check: PF-3's settings home on main is per-firm only and unversioned.
- Touch: part 1: new `platform-settings-registry.prisma`, a migration, new `api/src/platform/platform-settings/`, a feature file, a module-row page, a test. Part 2: PF-116's `security-page.tsx` (after PF-116 part 2), a browser test.
- Tests: change, get and audit; step-up 5:00 vs 5:01; refusals audited; schema refusals; revert; write-once versions; migration.
- Relies on: SA-12-17/19/27/28, SA-7-10, P-842.

**PF-117 (R1.117): staff administration, finished.** The invite link on an approved domain; deactivation that destroys factors and ends support sessions; reactivation as a new hire; the staff list; the account-manager handover; the Staff page.
- Duplicate check: PF-4s part 2 is merged with the access routes and names these pool-side steps as missing. There is no Staff page and no account manager on main.
- Touch: part 1: `system-identity/staff.ts` and `routes.ts`, new `invites.ts`, new `platform-staff-invites.prisma`, a migration, a test. Part 2: the stand-in credential store (after PF-116 part 1), `system-console/firms.ts`, new `account-manager.ts`, new `platform-account-manager.prisma`, `entitlements/storage.ts`, a test. Part 3: new `staff-page.tsx` and `accept-invite-page.tsx`, `firms-page.tsx`, `routes.tsx` and `frame.tsx` (after PF-116 and PF-119 part 2), a browser test.
- Relies on: SA-7-4/5/6/10/15/22/23/30, SA-2-26, P-842. The Cognito half stays with R1.5 (held: AWS).

**PF-120 (R1.120): our global templates and system emails.** Catalogue, drafts and versions, publish refusals, rollback, the 7-day notice with "Keep my current wording" and "Use the new wording now", ExpatReady emails read-only to firms and live at once, and Send me a test.
- Duplicate check: PF-19c part 1 (merged) is the firm's own templates. FO-5p (#4374) is the firm's agreement preview.
- Touch: part 1: new `platform-templates-catalogue.prisma`, a migration, new `messages/platform-templates/`, a feature file, a module-row page, a test. Part 2: new `platform-template-notices.prisma`, `notices.ts`, `send/messages.ts` (after #3406), `templates/templates.ts`, a test. Part 3: `templates-page.tsx`, `routes.tsx` and `frame.tsx` (after PF-117 part 3). Part 4: the firm templates screen.
- Relies on: SA-5-4/21/22/24/25/31/32/48/49/50/58/60/61/78, P-842.

**Questions for the tech lead**
1. Answered (Lead 9): PF-115 part 1 builds first; the PF-116 amendment is in batch 4.
2. PF-120's template key grants. SA-07 v2.17 Appendix A has them (seen 1 Dec, not applied): Owner and Content publisher write, test and publish firm starters; ExpatReady emails are publish, rollback and urgent correction, Owner only. *Recommend:* allow citing them into the row. Otherwise keep the Sample grants.
3. PF-115's go-live domain is Sample `expatready.com` until the founder names the company's domains. *Recommend:* keep it Sample.

PF-115 and PF-117 are ready. PF-120 is ready once Question 2 is answered.

**Done when:** each row passes `task-spec.py` with exit 0 (done), pr-rules and trace are green, and the Lead approves. **Risk:** low (records only). **How to revert:** revert this PR. **Cost:** US$0.

Item: none (records)
Duplicate check: read origin/main ed969dc37 on 1 Dec; every open PR's file list checked against the touch lists.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01MXNda6kgH19wDMaFyYpKXr
