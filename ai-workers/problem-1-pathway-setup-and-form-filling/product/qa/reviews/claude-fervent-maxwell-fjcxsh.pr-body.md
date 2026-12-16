Title: screens: R1.80 PL-5 Trust page extras: subprocessors, security.txt, SOC 2 line, security overview

Row PL-5 (screens, size S, feeds SEC-5), item R1.80. Rests on P-944 ("PL-5 after IR-8"), P-587, P-997, P-999, P-1000, P-993/P-994. No schema, no migration, no shared contract; `web-static.ts`'s catch-all now leaves `/.well-known/` to the API.

## What and why
The public Trust page (IR-8, #5631) had no subprocessor list, no `/.well-known/security.txt`, no SOC 2 line and no security overview. Now:
* **Subprocessors card** on `/trust`, drawn from one typed list, `api/src/platform/trust/subprocessors.ts`: name, purpose, when a firm's data reaches it, data location. Each entry names the settings and environment keys that turn it on (AWS hosting, SES, Cognito, Stripe, BoldSign, Zoom, Google, Meta/WhatsApp, Anthropic with "off today: live AI is off"). Every other setting is in `OWN_KEYS` with its reason. A location we have not read in the vendor's own terms says "Not confirmed yet" (never guessed).
* **`GET /.well-known/security.txt`** (RFC 9116): Contact (the support inbox, a Sample address while `SUPPORT_INBOX` is unset), Expires 180 days ahead of the request, Policy and Canonical on this copy's public address, the counsel line. Open to anyone, no database.
* **Security overview card** on `/trust`: "SOC 2 Type II: planned, not started." with its date and "We make no certification claim"; the security.txt link; a link to the overview page.
* **`/trust/security`**, the security overview page: the banner, the SOC 2 card, the four public claim cards from `claims.ts` and the subprocessors, with "Print or save as PDF" (the browser's print; no PDF package). Like `/trust` it needs no sign-in and calls no route.
* Every new legal line reads "Unconfirmed: no counsel."

## Plan
1. `subprocessors.ts` (no imports; read by the web page and the check). 2. `security-txt.ts` controller + `features/trust-security-txt.ts`; `web-static.ts` regex `(?!api\/|\.well-known\/)`. 3. `parts.tsx` `SubprocessorsCard`, `SecurityCard`; `public-trust-page.tsx` shows both; `security-overview-page.tsx` + route. 4. `tests/check_pl5_trust_extras.ts` (new); `check_ir8_trust_browser.ts` covers the cards, the SOC 2 line, the overview page and axe.

Done when: `check_pl5_trust_extras.ts` (with the copy's port), `check_ir8_trust_browser.ts` and `check_ir8_trust_claims.ts` exit 0 on an isolated copy; the new check fails when a vendor env key has no subprocessor entry; security.txt answers 200 text/plain with Contact and an Expires under one year; every legal line reads "Unconfirmed: no counsel".

Stop after 3 tries.

Duplicate check: read origin/main ef1a971f46 at 05:10 IST (row's check) and again on 067b82831f: searched BACKLOG*.md, open PRs, main's code and qa/BUGS.md for PL-5, subprocessor, security.txt, SOC 2; none. The unmerged branch `screens-pl3b-names` edits `check_ir8_trust_browser.ts` (no BACKLOG row): rebase on it if it merges first.

Mutation: in `check_pl5_trust_extras.ts`, a planted setting `PLATFORM_TWILIO_AUTH_TOKEN`, a planted environment key `SENDGRID_API_KEY` and the BoldSign entry removed are each reported; a planted Expires 400 days ahead, an Expires in the past and a file with no Contact are each reported. In the browser check, a planted unlabelled button is found by axe (IR-8's line).

Explainer: on `/trust`, below the four cards, a "Security overview" card (SOC 2 planned, not started; how to report a security issue; a link to the overview) and a "Subprocessors" card listing each outside company, what it does and where the data is kept. `/trust/security` is one printable page. `/.well-known/security.txt` gives the security contact.

## Checks
On bd64a1eb8a, `run-suites.sh --only` (exit 0): `check_forms_qa53` 53/53, `check_pl5_trust_extras` 27/27, `check_ir8_trust_browser` 40/40, `check_ir8_trust_claims` 10/10, `check_features_registry` 27/27, `check_pf8cf_edge_address` 15/15.

On 750b996d43, each suite on its own isolated copy built from the branch, started and stopped around its run:
* `run-suites.sh --only` (exit 0): `check_pl5_trust_extras` 22/22, `check_ir8_trust_browser` 39/39, `check_ir8_trust_claims` 10/10, `check_features_registry` 27/27. Earlier on ee8e9acc39: also `check_pf8cf_edge_address` 15/15 (web-static), `check_pf24_secrets` 84/84, `check_pl3_pricing_claims` 9/9.
* `check_pl3_pricing_browser` 13/13 run directly on its own copy (screens_pl3, :4597). Through run-suites it fails before any line: the runner renames the copy but this suite takes the bare copy name as its argument, so it looks for `xr_studio_screens_pl3` (pre-existing, not this PR's code).
* First live run found a real defect the offline part could not: security.txt answered 401 (the core guard wants a simulated person). Fixed with `@OpenRead` (ee8e9acc39); 22/22 since.
* `--changed` selects ALL (the new feature file's route is outside /api, so no suite maps to it); only the touched files' suites ran here; the PR's check runs the rest.
* Walk like a person at 375, 1024 and 1440 px (the browser check's screenshots, product/screens/IR-8/screenshots/PL5-*.jpg, looked at): `/pricing` → "How we protect your data" → `/trust` → the two new cards → "Read the security overview" → `/trust/security` → print media hides the button → Back to Trust. Fixed from the walk: the SES location showed a setting name; the overview page had two "Security overview" headings.
* eslint on the 10 changed code files: 0 problems. `graph.mjs --check`: exit 0. `count-any.mjs --against origin/main`: 413 at base, 413 now. Whole-project `tsc` runs out of memory in this container (8 GB heap); the web bundle builds (isolated.sh rebuilt it) and the suites load every changed file.

Docs read: none (no new library API: Nest `@Controller`/`@Get`/`@Header` as used elsewhere here; RFC 9116 fields read from the RFC's text in the row's research note)

Card: `MODULE.rows/PL-5.md` adds the entry point and the test.

Cost: US$0, live AI off.

On the demo: open `/trust` (no sign-in), scroll below the cards; open "Read the security overview" and press "Print or save as PDF"; open `/.well-known/security.txt`.

## Review and break
* Breaker on ee8e9acc39: Changes, 3 Major, 5 Minor (`screens/PL-5/break-report.md`). M1 Google also turns on Gmail: entry fixed. M2 a hosted copy's contact was a dead Sample address with no mark: the file now says so when `SUPPORT_INBOX` is unset (pass and fail lines added), question 1. M3 the sticky app header covered text in print: static in print on the overview (browser line). m1 opens at the top; m2 the security.txt address printed in full; m3 both dates named; m5 a visible "Data location" label. m4 not fixed: question 5. Fixed in the commit after 750b996d43.

* Review round 1 on ee8e9acc39: Changes, 4 Important, 2 Nits, 2 Pre-existing (`screens/PL-5/review.md`). I1 the open-route scan (`check_forms_qa53`) did not see security.txt: `@OpenRead` first, the route on one line (the scan read a decorator-only line ending in `)` as a controller mark), and the route in its REVIEWED list with its reason; 53/53. I2 the vendor scan missed keys read through named lists and keys only the deploy sets: the scan now reads quoted PLATFORM_*/STUDIO_*/APP_* names in api/src and the deploy's keys; the four archive and KMS keys are on the AWS entry; two mutation lines (a named list, a deploy-only key). I3 = breaker M1, I4 = breaker M2: fixed in d33b4f564b. N1 = question 4; N2 comment fixed. P1 = question 5; P2 (focus on body after a page change) app-wide, not this row. Fixed in 98d92780c0 and bd64a1eb8a.
* Review round 2 on 65193f7945 (the diff since ee8e9acc39): **Approve**, 0 Important, 2 Nits carried, not fixed (optional; a fix would need a third round). N3: the Sample flag trims `SUPPORT_INBOX` but the contact does not, so a blank (set but empty) value would print `Contact: mailto:` with no address. N4: a comment says the deploy scan reads APP_ names; it reads PLATFORM_/STUDIO_ only. Both for the follow-up with question 1. The reviewer also confirmed the QA-53 scan drops a route whose decorator-only line ends in `)`: question 6. The commits after 65193f7945 hold records only. Gate line staged in `qa/reviews/claude-fervent-maxwell-fjcxsh.pr-comments.md`.
* CI on dcfb4a31d7, `parts (15)`: `check_pffp_pdf` C4 failed twice (a code cause, this PR's): its guard allows the converter's key names in no app file but its own, and `subprocessors.ts` named them in `OWN_KEYS`. Fix: the self-hosted converter is no subprocessor, so its two entries and the two vendor words are gone (a comment says why). Carried in the same push (optional findings, per the PR rules): N3 / Copilot thread (a blank or padded `SUPPORT_INBOX`): `securityContact` reads the inbox once, trimmed, the Sample address marked when blank, pass and fail lines added; `support.ts` exports its Sample address as `SUPPORT_INBOX_SAMPLE` (additive); N4 comment fixed. Suites on the fix: `check_pffp_pdf` 41/41, `check_pl5_trust_extras` 29/29, `check_forms_qa53` 53/53, `check_ir8_trust_browser` 40/40, `check_pf18b_support` 41/41, `check_features_registry` 27/27 (run-suites --only, own copies); eslint 0. Needs a third review: a fresh reviewer's whole-head review (REVIEW.md §6).

## Questions
1. Question for the tech lead: there is no security inbox yet, so security.txt's Contact is the support inbox (`SUPPORT_INBOX`; a Sample `.example.com` address when unset, and the file then says "Sample contact … not monitored": breaker M2). `SUPPORT_INBOX` is set nowhere in `deploy/cdk`, so staging and production show the Sample line today. Recommendation: set a real security address in the deploy before launch; no code change needed beyond `SUPPORT_INBOX`, or a `SECURITY_CONTACT` setting in a later row.
2. Question for the tech lead: vendor data locations other than AWS say "Not confirmed yet" (not read from each vendor's own terms in a cloud lane). Recommendation: the founder or counsel fills them from the signed agreements; each is one line in `subprocessors.ts`.
3. Not listed: the Microsoft mailbox adapter (`messages/mailbox/graph.ts`) is built but no setting or environment key turns it on today; the check will require an entry once one does. (Gmail is on Google's keys and listed under Google: breaker M1.)
4. Question for the tech lead (breaker, not scored): `Expires` is computed per request (always 180 days ahead), so the file never goes stale; RFC 9116 uses Expires to show a file was abandoned. Recommendation: keep it computed until a real security inbox exists, then a fixed date in the config renewed by a yearly task.
5. Known, not fixed: any `Authorization: Bearer` header on security.txt gets the core guard's 403 "link only" (`core.ts:101`, before the open-read check); a reporter's tool does not send one. Changing the order of the core guard touches every route; not in this row.
6. Question for the tech lead (reviewer round 2): `check_forms_qa53.ts:43` silently skips a route whose decorators sit alone on a line starting `@OpenRead(` and ending `)` (it reads it as a controller mark). This PR puts the route on one line; the scan itself should list or refuse such a route. Recommendation: a small X-row.
