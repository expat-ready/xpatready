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
(filled in at each step)

Docs read: none (no new library API: Nest `@Controller`/`@Get`/`@Header` as used elsewhere here; RFC 9116 fields read from the RFC's text in the row's research note)

Card: `MODULE.rows/PL-5.md` adds the entry point and the test.

Cost: US$0, live AI off.

On the demo: open `/trust` (no sign-in), scroll below the cards; open "Read the security overview" and press "Print or save as PDF"; open `/.well-known/security.txt`.

## Questions
1. Question for the tech lead: there is no security inbox yet, so security.txt's Contact is the support inbox (`SUPPORT_INBOX`; a Sample `.example.com` address when unset). Recommendation: set a real security address in the deploy before launch; no code change needed beyond `SUPPORT_INBOX`, or a `SECURITY_CONTACT` setting in a later row.
2. Question for the tech lead: vendor data locations other than AWS say "Not confirmed yet" (not read from each vendor's own terms in a cloud lane). Recommendation: the founder or counsel fills them from the signed agreements; each is one line in `subprocessors.ts`.
3. Not listed: the Microsoft mailbox adapter (`messages/mailbox/graph.ts`) and the Gmail one are built but no setting or environment key turns them on today; the check will require an entry once one does.
