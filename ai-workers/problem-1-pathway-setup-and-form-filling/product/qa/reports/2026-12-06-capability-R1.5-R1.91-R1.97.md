# qa capability R1.5 · R1.91 · R1.97 — 6 Dec 2026, ~05:0x IST

Cloud qa, Opus 5.5 medium (P-788), Lead 32's ask, started by the desk. Main **5b02ea8fa** (main moved to 7312709e4 while I worked: records and a qa check only, no app code). Every walk and check ran twice, each on a fresh isolated copy started and stopped in the same command (`isolated.sh`, ports 4405, 4471, 4472, 4476, 4490, 4691); never :4400. Live AI off, US$0.

## Verdict
| Row | Was | Now | Clauses |
|---|---|---|---|
| R1.5 Staff sign-in | Partial 4/5 | **Partial 4/5** | c3 passkey not |
| R1.91 Plans and billing | Partial 1/3 | **Partial 3/4** (P-916 narrowed text applied) | c2 hosted portal on Stripe test mode not |
| R1.97 Audit chain | Partial 2/3 | **Partial 2/3** | c3 anchor in the real bucket not |

No row moves to Works this round. Nothing is red; each row waits on one named thing (below).

## R1.5 — what merged, what is left
**Merged since 3 Dec:** PF-4bs part 4 #4895 (set-password callback, new link, first Owner), PF-4br part 1 #4961 (28-day HttpOnly refresh cookie `xr_staff_refresh`, `POST /api/platform/session/refresh`, API only).
**Twice each:** j_5 by screens 28/28 (walk.mjs, 71 step shots); qa's `check_qa_r1_5_signin_walk` 24/24; `check_pf4bs_signin_page_browser` exit 0; `check_pf4br_refresh` 76/76; `check_pf4bs_callback` 34/34; `check_pf4bs_sign_in` 96/96.
**Left, exactly:**
1. **PF-4br part 2** (web and deploy): token in memory only, refresh before `expiresIn` and on a new tab's first load, "Please sign in again" on 401 `SIGN_IN_AGAIN`; CDK `RefreshTokenValidity` pinned. Not merged, no PR open. Until then the 28-day stay is API-only: a person still loses the session per tab.
2. **PF-4bp passkeys** (2 PRs: pool, then page with "Sign in with a passkey"): not built, no PR. The pool half is on main (`deploy/cdk/lib/service.ts`: `allowedFirstAuthFactors.passkey`, `MULTI_FACTOR_WITH_USER_VERIFICATION`, domain mode only); the app client's `ALLOW_USER_AUTH` stays off; no-domain staging has no passkeys. QA-643 stays open.
3. **Real-pool lines**: a staging sign-in on Cognito (AWS window).
Open Minors unchanged: QA-623, QA-832, QA-840.

## R1.91 — scored against P-916's narrowed Done when
Done when now: "An Owner changes plan (incl. yearly) with price and timing first; card, invoices and cancel through Stripe's hosted portal from Plan and billing (P-916); each change sends its email; a non-Owner refused". Own card, invoice and cancel screens and refunds: R1.91-later (BACKLOG).
**Twice each:** j_90 34/34 (ends at R1.91's first step, "Manage plan and billing"); j_91 locally: every step HELD (no key here, exit 0, as designed); `check_pf16_plan_change_browser` exit 0 (BR-1 to BR-3: plans, period switch by keyboard, price, timing and amount due before Confirm; Admin no Change plan, 403); `check_pf16_billing_emails` 42/42; `check_pf16_billing_rules` 58/58; qa's `check_qa_r1_91_plan_walk` 10/10 (updated, below).
* c1 change plan incl. yearly, price and timing first → **confirmed** (screens).
* c2 card, invoices, cancel through the hosted portal → **not**. "Manage plan and billing" is offered; Open portal returns Stripe's hosted session only on **recorded** test-mode answers. The live case prints `SKIP … PLATFORM_STRIPE_TEST_SECRET_KEY not set here (the keyed j_91 run, R1.91-4, proves it)`.
* c3 each change emails → **confirmed** underneath (fake mail): plan change, monthly→yearly, lower plan booked, yearly→monthly notice, cancel set in the portal, undo silent, Admin sends nothing.
* c4 non-Owner refused → **confirmed** (Admin: no Change plan; preview and portal 403).
**Lead 32's ask (Works from walks-stripe [47580787287](https://github.com/expat-ready/xpatready/actions/runs/47580787287), job 145864510815 j_91 on 805f24234): held.** I read the job log. It is 11/11, but its steps are W1-W5 only: the key is a test key, an unsigned body gets 400, the set-up script writes the 3 plans' prices, the relay delivers `customer.subscription.created` ("no firm matched"), a duplicate and a wrong signature are refused. It opens no portal, changes no plan and sends no email. The header of `j_91.ts` says "Part 4 adds the Owner's journey by screens … and carries `Completes: R1.91`". Under P-606 and P-339 that run cannot hold up c2 or a Works verdict. Never follow blindly: this is the evidence, for the Lead to rule on.
**Left, exactly:** **R1.91-4** (shape `screens/R1.91/shape.md` §2): a keyed j_91 that walks the Owner by screens on Stripe test mode: change plan, yearly, Manage plan and billing → hosted portal session, cancel → "Cancels on <date>", each email once. Then one walks-stripe run on main. The R1.91-3 reviewer flagged on 5 Dec that it "needs a row"; BACKLOG has none → **QA-878** (Gap).
**qa's own check updated** (`tests/qa/check_qa_r1_91_plan_walk.ts`): W1 now looks for "Manage plan and billing" (P-916), not our own Cancel/Update card. U1 and U3 accept the 503 in words that a keyless copy has given since #4781 ("Plan changes need our billing provider, which is not set up on this server. Nothing was changed."). Before the update it was 7/10, from these three stale lines. After: 10/10 twice.

## R1.97 — what merged, what is left
**Merged:** QA-844 #5054. The anchor job runs at :15 and :45 UTC. When a chain head has advanced and links from the last anchor, it writes it to `audit-chain/<chain>/head-<seq>.json`. Every run checks each chain against its latest anchor; a mismatch gives `audit_chain_break` on every run while it lasts; a failing write gives `audit_write_failed`.
**Twice each:** `check_qa844_chain_anchor` 59/59; `check_aud1c_chain` 43/43 (copy :4476; my first pass without a copy failed only its part B, `fetch failed`); `check_aud1c_checker` 44/44.
**Live lock:** proved 5 Dec in the founder's CloudShell (`qa/evidence/2026-12-05-R1.97-object-lock-live-proof.md`): delete, shorter retention and a governance switch were all refused on the proof bucket, ca-central-1. **QA-844 closed.**
**Left, exactly:** staging has run #5054 since deploy [47580764097](https://github.com/expat-ready/xpatready/actions/runs/47580764097) (25c548b45, 23:08 UTC 5 Dec). Still owed: one read of the staging archive bucket from CloudShell (`aws s3api list-objects-v2 --prefix audit-chain/` + `get-object-retention` on one head) showing an anchor under COMPLIANCE with its retain-until date. Then c3 is confirmed and R1.97 can go to Works. Proof-bucket cleanup is due 7 Dec.

## Bugs
0 Blocker · 0 Critical · 1 Major new (**QA-878**, Gap, R1.91: no row for R1.91-4) · 0 Minor new. Closed: **QA-844**.

## Coverage, suites, graph
Not rerun this capability round (c8, run-suites, graph.mjs); the last after-merge figures stand. The rows are proved by the walks and checks above.

## What I could not test
* A headed walk as a person (cloud, no display): replaced by the screens-only walks, twice.
* Shared demo :4400 read-only (QA-13): not reachable from this cloud copy.
* Anything on AWS or Stripe test mode with a key (none here, by design).

## Questions for the tech lead
1. R1.91: is a keyed j_91 that walks the Owner (R1.91-4) what c2 needs? My recommendation is yes, a runtime row now. The alternative is to accept the recorded portal answers for c2 and rule Works on the wiring run. That would be your ruling; qa would cite it.
2. R1.97: can the desk do the staging bucket read in tomorrow's CloudShell slot, together with the 7 Dec cleanup?

## Suggestions
* R1.91-4 row (runtime, ~350 lines, `Completes: R1.91`). *Needed for the proof*, *Capability*.
* PF-4br part 2 before PF-4bp: the 28-day stay means nothing to a person without it. *Needed for the proof*, *Capability*.
