# Domain check before the verification sitting (8 Dec 2026)

Records lane, read-only. Why: the founder chose "Yes, start today (Recommended)" (~07:4x IST 8 Dec) on Google OAuth verification (with CASA) and Microsoft publisher verification (SA-8-68/70). Google's step 1 is a verified company domain in Search Console, with a public homepage and a privacy policy on that domain (https://support.google.com/cloud/answer/13463073). Microsoft needs the Partner Program account's email domain to match the app's publisher domain (https://learn.microsoft.com/en-us/entra/identity-platform/publisher-verification-overview).

Paths below are relative to `ai-workers/problem-1-pathway-setup-and-form-filling/` unless they start with `prototype/` (same folder). Repo state: origin/main at 235b86f7.

**Live checks could not be run from this cloud lane.** Three tries, all blocked by this session's network policy, not by the sites:
1. `curl -sv https://expatready.com` (02:17 UTC 8 Dec): the agent proxy answered `403 Forbidden (agent proxy: no rule or network setting allows this host)`; same for expatready.ca and for dns.google / cloudflare-dns.com (DNS over HTTPS).
2. The web-fetch tool, same day: `getaddrinfo ENOTFOUND` for every host (expatready.com, www., app., booking., expatready.ca, dns.google).
3. Web search for "expatready.com" (standard): no result from that site (it is not indexed, or nothing is published there; a search cannot tell which).

So every "live?" answer below is **not checked**; the Lead runs the five commands in §2 on the Mac (one minute, no sign-in).

## 1. Which domain the product uses or plans

**Decided: `expatready.com`.** Nothing in the repo names a different production domain.

| Evidence | What it says |
|---|---|
| `product/decisions/DECISIONS-P-1-to-P-764.md:164` (P-607 (2), 15 Nov) | Founder chose "expatready.com, Route 53 (Recommended)": firms at `<firm>.expatready.com`, a `staging.` sub-zone. |
| `product/decisions/DECISIONS-P-1-to-P-764.md:146` (P-625 (2), 16 Nov) | "Per-firm subdomains, SES production mail and Google's app review need a real domain." |
| `product/DECISIONS.md:180` (P-785 (4), 22 Nov) | Founder: "I want lab.[the firm's domain]" for the staging proof. |
| `product/DECISIONS.md:75` (P-890, 2 Dec) | Staging later moved to AWS's own address ("Skip DNS, use AWS address"); no staging domain. |
| `prototype/studio/deploy/cdk/lib/service.ts:12-13` | `DEFAULT_DOMAIN = "expatready.com"` (P-607); staging = `staging.<domain>`. |
| `prototype/studio/api/src/platform/config/settings.ts:27` | `DEFAULT_ADDRESS_SUFFIX = "expatready.com"` (firm web addresses). |
| `prototype/studio/ports/messages.ts:26`, `prototype/studio/api/src/platform/settings.ts:256` | Account mail From, Sample `no-reply@expatready.com`. (`ports/messages.ts:19` `messages@mail.expatready.example` is a placeholder.) |
| `product/ENVIRONMENT.md:72` (PF-4bv, 6 Dec) | SES sender identity verified in ca-central-1: the founder's own address on the expatready.com domain. |
| `product/design/accounts-register.md:13-15` | expatready.com: DNS at Cloudflare, company mailbox on Google Workspace, registrar GoDaddy; all Expat Ready's own (founder, 29 Nov). |
| `product/design/outside-dependencies.md:12` | "expatready.com · DNS (Cloudflare) and mailbox Workspace control … done 29 Nov". |

**Other names found, none of them a candidate:**
- Subdomains of expatready.com in code and tests: `app.`, `booking.`, `lab.`, `staging.`, `staging.lab.`, `app.staging.lab.`, `mail.`, and sample firm addresses (`maple.`, `sample-firm.` …). All sit under the decided domain.
- `expatready.ca`: placeholder text in a form field (`prototype/studio/web/src/modules/system/security-page.tsx:94`) and test data (`prototype/studio/tests/check_pf115_*.ts`, `check_pf117_*.ts`). No decision row owns it.
- `expatready.net`, `.io`, `.dev`, `.org`, `.co`, `.app`, `xpatready.dev`, `evil-expatready.com`, `xn--expatready-.com`: test inputs only (lookalike and refusal cases).
- `expatready-staging.com`: named once as a possible staging domain (P-625 (1)); never bought (P-890).

**Not domain rows (for the record):** P-674 to P-677 are the repository clean-up (plan, October history, repo name "platform", business plan out), `decisions/DECISIONS-P-1-to-P-764.md:94-97`. Track C1 is that same clean-up (`product/design/research-inventory-2026-12-08.md:28`). P-801 is about immigration-domain questions, not web domains (`product/DECISIONS.md:164`).

**One record mismatch for the Lead:** P-607 says DNS moves to Route 53; the accounts register (`accounts-register.md:13`) and P-640 (3) say DNS is at Cloudflare. For Search Console it does not matter (a TXT record works at either), but the sitting needs to know which console to open: per the register (newest, 29 Nov), **Cloudflare**.

## 2. Is each domain live? (homepage, privacy, terms)

| Host | Resolves? | Homepage | Privacy page | Terms page |
|---|---|---|---|---|
| expatready.com | not checked (blocked, see top) | not checked | not checked | not checked |
| www.expatready.com | not checked | not checked | — | — |
| app.expatready.com / booking.expatready.com | not checked | — | — | — |

What the repo itself says:
- **No public homepage is planned in any row yet:** `product/design/real-product-path-2026-11-30.md:179`: "Production first deploy and DNS cutover for `expatready.com` (apex, `www`, Cloudflare delegation) and a public marketing or landing page (where firm sign-up starts): no row found."
- **The app is not deployed on the domain:** production needs its domain (`service.ts:145`), and staging runs on the AWS address with no domain (P-890). So the in-app `/legal/privacy` and `/legal/terms` are not live on expatready.com from our side.
- A landing page at `/` inside the app is proposed (`product/qa/reviews/claude-screens-ir12-front-door.pr-body.md:13`; `product/design/second-track-IR-rows-2026-12-07.md:109`), but it is part of the app, so it is live only when the app is deployed on the domain.

Commands for the Lead on the Mac (read-only, no sign-in), record status and title only:

```bash
dig +short expatready.com A; dig +short www.expatready.com A; dig +short expatready.com NS
```

```bash
for u in https://expatready.com https://www.expatready.com https://expatready.com/privacy https://expatready.com/terms; do echo "$u $(curl -s -o /dev/null -w '%{http_code} %{redirect_url}' -L "$u")"; done
```

```bash
curl -sL https://expatready.com | grep -io '<title>[^<]*'
```

## 3. Privacy and terms text already in the repo

| What | Where | Google user data / Limited Use? |
|---|---|---|
| Terms of Service, Privacy Notice, Data Processing Terms (IR-13) | `prototype/studio/web/src/modules/platform/legal/legal-text.ts` (49 lines), shown by `legal-page.tsx` | **No.** No mention of Google, Gmail, Calendar, OAuth or the Limited Use statement. Privacy "Who we share it with" says providers are "not settled yet" (line 34). |
| Status of the text | `legal-text.ts:2-4`, `:12` | "Sample wording written by the product team, not by a lawyer: Unconfirmed: no counsel." Version `sample-2026-11-15` (`:16`, `:28`). |
| Routes | `prototype/studio/web/src/modules/platform/routes.tsx:54-58` | `/legal/terms`, `/legal/privacy`, short `/terms`, `/privacy`. |
| Footer links | `prototype/studio/web/src/components/public-footer.tsx:8-9` | Footer links to both pages. |
| Backlog row | `product/BACKLOG.md:1330` (IR-13) | "Public /terms and /privacy and a footer (Unconfirmed: no counsel)". |

Google's review needs the privacy policy to say how the app uses Google user data, and an app with restricted Gmail scopes is held to the Limited Use requirements; the current text has neither. Writing that text is a later row (sample wording, no counsel); this lane does not write it.

## 4. Email domain for the Microsoft Partner Program

- **Not stated anywhere in the repo.** Microsoft rows: `product/design/accounts-register.md:16` ("Partner Center / Entra … founder … deferred (P-621)"), `product/design/outside-dependencies.md:10` ("not started … deferred 16 Nov"), `product/design/research-booking-calendar-2026-11-16.md:119` (needs a verified partner account, "a custom publisher domain" and an Entra work account).
- The team's requirement: "publisher domain that is not `*.onmicrosoft.com`" (`domain/requirements-2026-11-02/02-functional-requirements/super-admin/SA-08-platform-integrations-and-infrastructure-rails_v2.13_2026-10-25.md:579`).
- The only company mailbox on record is Google Workspace on expatready.com (`accounts-register.md:14`; ENVIRONMENT.md:72 for the SES sender). So the natural match is an `@expatready.com` address, with expatready.com as the publisher domain. That is an inference, not a recorded choice.
- **Conflict to note:** P-621 (`decisions/DECISIONS-P-1-to-P-764.md:150`, 16 Nov) deferred Microsoft ("Microsoft is not required at this stage"). Today's founder answer starts Microsoft publisher verification, which reverses that deferral; the Lead records it.
- **Scope note:** the calendar research says Calendar's `calendar.events` is sensitive, not restricted, so no CASA (`research-booking-calendar-2026-11-16.md:117`); CASA applies because of the Gmail "Continue with Google" route (SA-08 v2.10 line 14: verification and CASA "at least 10 weeks before launch").

## 5. Ready / missing for the sitting

| Item | State | Evidence |
|---|---|---|
| Domain chosen | **Ready**: expatready.com | P-607 (2); `service.ts:13`; `accounts-register.md:13-15` |
| Domain owned, DNS under our control | **Ready** (founder's word, 29 Nov); registrar lock, auto-renew, MFA still "to confirm" | `accounts-register.md:13,15`; `outside-dependencies.md:12` |
| Domain verified in Google Search Console | **Unknown**: no record in the repo | no hit for "Search Console" in product/ |
| Homepage live on expatready.com | **Unknown** live; **missing** as a planned row | blocked here; `real-product-path-2026-11-30.md:179` "no row found" |
| Privacy policy live on the same domain | **Missing** from our side: the in-app page exists but the app is not on the domain; its text lacks Google user data / Limited Use | `legal-text.ts`; `service.ts:145`; P-890 |
| Terms live on the same domain | **Missing** (same reason) | `routes.tsx:54`; P-890 |
| Matching email domain for Microsoft | **Likely ready** (Workspace mailbox on expatready.com) but **not recorded** as the Partner Program email | `accounts-register.md:14,16` |
| Microsoft work stage | **Reversal needed in the records**: P-621 deferred it | `DECISIONS-P-1-to-P-764.md:150` |

**So the sitting can start Search Console verification of expatready.com (TXT record at Cloudflare), but cannot finish Google's brand check until a homepage and a privacy policy that covers Google user data are public on expatready.com.** The cheapest way there is the Lead's choice (a static page on the domain, or the app's landing and legal pages once the app is served on it); this file records only what exists.
