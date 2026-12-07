Title: runtime: QA-904 — a refused portal action's Problem Details keep "status" as the HTTP status (PF-4pw, R1.62)

**What and why.** QA-904 (qa capability R1.62, Minor; Lead 43's ruling on #5560): when staff try a portal action the client's access state does not allow (Invite on an invited or active client, Resend, Re-invite, Suspend, Restore, End sessions), the answer is HTTP 409 with Problem Details whose `status` is the account state (`"PENDING_ACTIVATION"`, `"ACTIVE"`), not 409. `staff/service.ts:277` passed `{ code: "PORTAL_STATE", status }` as extras, and the shared `problem()` spreads extras after `status`, so they overwrote it. RFC 9457 §3.1.4: `status` is the HTTP status code, a number. A client reading it as a number got a string.

**What it does.**
* `api/src/platform/client-identity/staff/service.ts` `refuse()`: the state goes in its own member, `accessState`; `status` stays 409. The words and `code: "PORTAL_STATE"` are unchanged.
* Nothing reads the old member. The staff panel (`web/src/modules/platform/client-access/panel.tsx`) takes the HTTP status from the response (`StaffApiError.status`) and refetches the access state after a 409. Tests check `code` and `detail` only.
* `tests/check_pf4pw_portal_access.ts`: one new case right after DW3's refused Invite: `status` 409, `accessState` `PENDING_ACTIVATION`, code `PORTAL_STATE`.
* **Not here:** `problem()` (`identity/keys.ts`) still lets any caller's extras overwrite `type`, `title`, `status` or `detail`. A sweep found no other caller passing `status` (below). Hardening `problem()` itself is a shared change, offered as a question.

Card unchanged: api-platform's routes, tables and invariants are the same; only a member of a 409 answer is renamed.

**Plan (as built).** One line in `refuse()` and its doc comment; one test case in the module's own suite.

**Done when** (`tsx --tsconfig studio/api/tsconfig.json studio/tests/check_pf4pw_portal_access.ts`):
* fail: an Invite on an invited client answers 409 with `"status": 409` (a number) and the state in `accessState`, code `PORTAL_STATE`. On main this case fails (`"status":"PENDING_ACTIVATION"`, 73/74); on the branch it passes (74/74).
* qa's walk step "QA-904" in `tests/qa/qa_r162_walk.cjs` checks the same answer through the API (`aj.status === 409`).
* Stop after 3 tries on the same test.

Mutation: `refuse()` passing `{ code: "PORTAL_STATE", status }` again (main's line) -> tests/check_pf4pw_portal_access.ts fails (exit 1, 73/74; QA-904's case red: "status":"PENDING_ACTIVATION")

**Checks and results** (scratch databases and isolated copies, never :4400; live AI off, US$0):
* `check_pf4pw_portal_access.ts`: main's service.ts 73/74 (QA-904 red); branch 74/74.
* Neighbours on 7efd2d3 (`run-suites.sh --only`, each on a fresh copy), all exit 0: check_pf4pw_portal_access 74/74, check_pf4ps_access_panel_browser 42/42 (its Restore-on-revoked 409 reads `code`), check_pf4p_client_identity 67/67, check_pf4ps_portal_home_browser 52/52, check_pf4pa_activation 82/82.

**Review round 1 (7efd2d3):** fresh reviewer **Approve 7efd2d33e7ad8fc26abffd9f67b978fc6f16910b**, 0 Important, `qa/reviews/claude-runtime-qa904.review.md`. It traced the 4 callers of `refuse()` and found no reader of the old member. It also re-ran the mutation: 73/74 red, then restored.
**Left open:** Nit N1, `problem()` spreads extras after the reserved members. That is the question below.
* eslint on the touched files: clean.

**Question for the tech lead.** Should `problem()` (`api/src/platform/identity/keys.ts:63`) put `type`, `title`, `status` and `detail` after the extras, so no caller can overwrite them again? Recommendation: a small runtime row with a unit check. No caller does it today, and the change touches every platform route's answers.

Duplicate check: fresh `git fetch` at 07 Dec 06:12 IST, origin/main `1c84dd007def0df66e60f2c1978d8fb61a9c00ac`. Searched every open PR's files for `client-identity` (none), open PR titles for QA-904 or portal (none), BACKLOG.md and qa/BUGS.md (QA-904 Open, this row).
Docs read: none (no new library API).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKowRsmo78ZLx9xvHvWi
