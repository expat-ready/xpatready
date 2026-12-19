# CL-A break report: shell route guard (R1.80), PR #7792

Breaker run on head `532a29b3adaacbe8cb9cd9ce9ac4a929ecb46f9f` (branch `claude/bug-cluster-a-shell-route-guard`), 18 Dec 2026.
Area: sign-in and permissions. Rows: QA-1345 (a case person at a Content address that is not a page), QA-1330 (Sign out
lands on the front door), QA-1351 (GET /api/demo/status as a case read). Live AI off, US$0, Sample firm and people.

Copies: local `zsh studio/tools/isolated.sh brk_cla 4511 start --ttl 90 AI_LIVE=off PLATFORM_IDENTITY=local`; staging
(off a local copy) `brk_clb` on :4512, details under QA-1351. Both stopped at the end. Chromium through
`acceptance/lib/launch-options.cjs` `launchOptions()`. Probe scripts were in the scratchpad only; no repository file except this one.
`tests/check_cluster_a_shell_route_guard.ts 4511 xr_studio_brk_cla`: 26/26 passed, exit 0.

## Findings

### S1 (Should) QA-1330: with a simulated person stored, Sign out still lands in the simulated case area
- Steps: local copy. Store a simulated person first (`localStorage["xr-actor"]="user-O"`, as the picker or the sign-in
  page does), then sign in as the Owner (`user-R`, local stand-in sign-in). Open `/cases/<id>` at 1440 px. The header shows
  Sign out. Click it.
- Expected (the row's own promise): the front door `/` with "Sign in", never the simulated case area.
- Actual: the tab ends at `/cases` in the simulated case frame (`data-frame="cases"`), with the person picker
  ("Acting as … Case officer … Simulated") and the Case officer's case list. No front door, and no Sign in link. With
  `xr-actor=user-P` (a client) it ends at `/cases` in the client frame, reading "Cases are for the case officer".
- Why: `releaseKept` (web/src/lib/api.ts:58-63) releases only the kept firm holder. The front door
  (`/`, IR-12 BR-1) then still finds a *chosen* person (`chosen = stored !== null`, api.ts:20-22) and forwards to that
  person's home. The fix covers only a browser that never picked a person. This is local copy only: off a local copy
  there is no picker and `/cases` is behind SignInGate. It still hits any recording made on a local copy after the picker or
  the `/account` page has been used in the same browser.

### S2 (Minor) QA-1351: a client now reads the whole demo status, including a server folder path
- Steps: `curl -H 'x-actor: user-P' localhost:4511/api/demo/status` (the same for user-O, user-Q, user-R).
- Expected: the answer the page needs (useDemoOn reads only the status code and the content type, api.ts:140-143).
- Actual: 200, 2429 bytes. The body has the full `scope`: row counts of the whole workspace (cases, AI proposals, activity),
  `folder` ("…/studio/var/isolated-brk_cla/workspaces/demo", the server's own path), `preserved` file counts with sha256,
  `checkpoint` and `story`.
- Weight: local copy only, and any caller there can already send `x-actor: user-A` and get the same answer. So there is no
  new reach, only a wider audience by design (api/src/main.ts:139-144). Recorded so that nobody later reads "a case read"
  as meaning safe for a client off a local copy.

### S3 (Minor) QA-1345: for a client, "Go to your home" opens a page that says it is not theirs
- Steps: `xr-actor=user-P` (Client A) or `user-Q`, open `/library`, then press Enter on "Go to your home".
- Expected: the client's own home.
- Actual: `href="/cases"`, and the page there reads "Cases are for the case officer" (the client frame, no h1 read). The
  target comes from `useRootTarget` (unchanged by this PR). The new Page not found makes this the client's way on from
  every stray address, where before they saw the "Open your cases" notice, which led to the same place.

## Attempts that held (no finding)
- **QA-1345, guard against router:** 29 addresses were checked as the Case officer, and the same addresses as the Configuration
  author for contrast. For every one, the guard's choice matched what the Shell's own routes draw: `/library`, `/c`, `/c/`,
  `/review/change`, `/review/change/`, `/content/x`, `/C/abc/xyz`, `/c/abc/xyz/extra`, `/review//proposals`, `/zzz`,
  `/studio`, `/a%20b`, `/%7Econtent`, `/content%2Fx`, `/library%2Ffields` and 200 encoded Arabic letters gave Page not found
  ("Go to your home" → /cases, tab "Page not found · ExpatReady"). `/content/`, `/content//`, `/library/fields/`, `/ai/`,
  `/release/`, `/c/abc`, `/c/abc/jobs/`, `/c/abc/jobs/zz`, `/review/change/%2F`, `/library/fields/%E2%9C%93` and a
  3000-character field key gave the notice, and the author got the real page at each of them. `/Content` and
  `/LIBRARY/FIELDS` are Page not found for both people (the top route table is case-sensitive), so the two agree.
  No page errors. Guard list = route table (check G, 26 paths).
- Case officer, Representative user-R, Client A user-P, Client B user-Q at 1440, 390 and 512 px (1024 px at 200 % zoom):
  `/content` keeps the notice with "Open your cases". `/library` is Page not found. Tab-only reaches "Go to your home"
  and Enter follows it. No sideways scroll. axe 0 serious or critical at 1440 and 390 px (check K).
- **QA-1330 (no person stored):**
  - Sign out from a client page (`/clients/<id>`) lands on `/` with Sign in.
  - Sign out from a case page at 1440 px and at 390 px lands on `/` with Sign in, with no "no longer valid" text.
  - Two tabs of the same person: tab A's Sign out sends both A and B to `/` with Sign in.
  - Server sign-out answering 500 (sign-out and end both routed to 500) still lands on `/`.
  - The session ended by itself (ended server-side with the bearer token, page kept at 390 px): the page keeps the firm frame
    with Sign out, and Sign out then lands on `/` with Sign in.
  - After Sign out, Back leaves the tab (the case page was replaced), and Forward and reload stay on `/`.
  - Back after a client-page Sign out opens `/clients` in the simulated frame, a local-copy page with nothing of the Owner.
  - Signing in again as the Case officer in the same tab names only them. sessionStorage holds one workspace list, the new
    person's, and the Owner's list and drafts are gone.
- **QA-1351 on the local copy:** user-O, user-P, user-Q, user-R and user-A get 200. No `x-actor` gets 401, and so does
  `zz-nobody`. `Authorization: Bearer …` is refused by the link-only rule, as before. The route is not CASE_SIDE (core.ts:211),
  so `x-staff-session` does not bypass the known-person check (core.ts:177-180).
- **QA-1351 off a local copy (tech lead's ask, PR comment 7845538196):** copy `brk_clb` on :4512, started with
  `zsh studio/tools/isolated.sh brk_clb 4512 start --ttl 45 AI_LIVE=off PLATFORM_ENVIRONMENT=test PLATFORM_COGNITO_USER_POOL_ID=ca-central-1_abcdefghi PLATFORM_COGNITO_CLIENT_ID=<26 random> PLATFORM_STRIPE_SECRET_KEY=sk_test_<32 random> PLATFORM_STRIPE_WEBHOOK_SECRET=whsec_<32 random> PLATFORM_SES_REGION=ca-central-1 PLATFORM_SES_SENDER=no-reply@sample.example PLATFORM_BOLDSIGN_API_KEY=<40 random> PLATFORM_ZOOM_CLIENT_ID=<22> PLATFORM_ZOOM_CLIENT_SECRET=<32> PLATFORM_ZOOM_WEBHOOK_SECRET_TOKEN=<22> PLATFORM_SECRET_BOX_KEYS=1:<32-byte base64> PLATFORM_SECRET_BOX_KEY_VERSION=1 PLATFORM_FILES=local`
  (the settings of `tests/check_staging_reset_actor.ts`, random values made by this run). `/api/health/ready` gave 200.
  As a control, `/api/session` with `x-actor: user-O` gave 401 (the simulated header is refused off local).
  `curl -s -o body -w '%{http_code} %{size_download}' [-H <header>] localhost:4512/api/demo/status` gave
  **404 with a 0-byte body and no Content-Type** for each of these: `x-actor: user-O`, `user-R`, `user-P` (client),
  `user-A`, no header, `x-staff-session: abc.def`, `x-system-session: abc` and `authorization: Bearer abc`. The same with
  `x-actor: user-O` for `/API/DEMO/STATUS`, `/api/demo/status/`, `/api/demo/status?x=1` and `/api/demo`.
  For contrast, the local :4511 with `user-P` gave 200 and 2429 bytes.
  Limit: the staff-session header was a made-up value, because a staging copy has no local stand-in sign-in. demoOff
  (api/src/demo-off.ts:21-26, mounted at main.ts:272) answers before any guard reads the header, so a real token takes
  the same path.

## Not tried
- Two in-app workspace tabs (a case page and a client page both mounted) during Sign out. `leftAt` is the window's
  pathname (session-restored.tsx:37), so a hidden tab at another address is not "leaving". Read only, not run.
- Whether origin/main behaves the same in S1 (no main copy was built).
- Concurrency, uploads and the 100-program budgets: not in this change.

## Count
- Must: 0
- Should: 1 (S1)
- Minor: 2 (S2, S3)
