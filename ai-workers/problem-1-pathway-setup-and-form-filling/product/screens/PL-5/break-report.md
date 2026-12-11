# PL-5 (R1.80, Trust page extras) break report

Branch `claude/fervent-maxwell-fjcxsh`, head ee8e9acc39 (against origin/main 067b82831f). Isolated copy `brk_pl5` on :4596
(`AI_LIVE=off PLATFORM_IDENTITY=local`), started and stopped by the breaker; never :4400. US$0, no model call.
Scope: the backlog row (BACKLOG.md:1235) and the PR body. There is no `screens/PL-5/concept.md`, so the row is the "what gets built".
Paths below are relative to `prototype/studio/`.

**Verdict: Changes.** 0 Blocker, 3 Major, 5 Minor.

## Findings

| # | Sev | What I did | Expected | Actual | Where |
|---|---|---|---|---|---|
| M1 | Major | Compared the Google subprocessor entry with the code that uses Google's keys | Every way a firm's data reaches Google is listed, with "each entry tied to the key that turns it on" (row) | The entry says only "Calendar connections / When a staff member connects a Google calendar". The same keys (`PLATFORM_GOOGLE_CLIENT_ID`/`_SECRET`) also turn on the **Gmail mailbox** connection, which reads a firm's client email (`features/platform-mailbox.ts:2,40-43` binds `GmailMailbox` when the Google client is set; `platform/messages/mailbox/connections.ts:105`). The public list understates what Google holds. PR body question 3 ("no setting or environment key turns [Gmail] on today") is wrong. The key check passes because the key is listed, but under the wrong purpose. | `api/src/platform/trust/subprocessors.ts:32-33` |
| M2 | Major | Read where `SUPPORT_INBOX` is set for hosted copies | A hosted security.txt gives a working security contact, or is clearly marked Sample | `SUPPORT_INBOX` is set nowhere in `deploy/cdk` (grep). Staging and production would publish `Contact: mailto:support@expatready.example.com`, an address no one can reach, below the line "Report a suspected vulnerability here". Nothing in the file says it is a Sample. The PR raises this as a question, but the code ships it as is (AGENTS.md rule 4: label it Sample). | `api/src/platform/trust/security-txt.ts:20,33`; `api/src/platform/support/support.ts:37` |
| M3 | Major | Opened /trust/security, scrolled down (or followed the overview link, which lands at scrollY 389, see m1) and printed (`emulateMedia print` + `page.pdf`, A4) | The printed overview shows every card in full | The app header is `sticky top-0` and is not hidden in print. It prints at the scroll offset, over the page content: it covers the "Hosted in Canada" card's "… Production at launch" line and counsel line, which are the lines that keep the claim honest. Printed from the top, the header and breadcrumb still print. Screenshots: scratchpad `scr-1.jpg` (overlap) vs `top-1.jpg`. | `web/src/components/frame.tsx:124`; `web/src/modules/platform/trust/security-overview-page.tsx:23` |
| m1 | Minor | Tabbed to "Read the security overview" on /trust and pressed Enter (1024 px) | The new page opens at its top, with focus at the start or on the h1 | It opens at scrollY 389 with focus on `<body>`. The h1 and the Print button are above the fold. This may be app-wide router behaviour, but it hurts this page's main action. | `web/src/modules/platform/trust/parts.tsx:71` |
| m2 | Minor | Read the printed PDF as a buyer would | The paper copy carries the security contact | It says "the contact in our security.txt" with a link that does not survive printing. The PDF has no address or URL to follow. | `parts.tsx:70` |
| m3 | Minor | Read the overview's dates | One "As of", or each date clearly scoped | The subtitle says "on one page. As of 7 December 2026" (claims.ts `AS_OF`), while the SOC 2 line and the subprocessors say 11 December 2026 on the same page. | `security-overview-page.tsx:22` |
| m4 | Minor | Sent `Authorization: Bearer x` to GET /.well-known/security.txt | 200 (RFC 9116: open to anyone; a stray header changes nothing) | 403 `link-only` with the words "A person's own link reaches only their own questions…": wrong for this file. `x-actor`, Basic auth and a session cookie all get 200. | `api/src/core.ts:101` (guard runs before the open-read check) |
| m5 | Minor | Read the subprocessor rows at 375/320 px (and with no column heads at 1024+) | Each value labelled for sighted readers | "Data location" is `sr-only`. On a narrow screen a bare "Not confirmed yet" under the purpose reads as if the vendor is unconfirmed. The table has no visible column headings at any width. | `parts.tsx:53` |

Also noted, not scored (design, for the tech lead): `Expires` is recomputed per request (now + 180 days), so the file never goes stale. RFC 9116 §2.5.5 uses Expires to flag an abandoned file. A dated value set in code would carry that meaning.

## What held
* GET /.well-known/security.txt: 200 `text/plain; charset=utf-8`; Contact, Expires (2027-06-09, under a year), Preferred-Languages, Policy, Canonical, the counsel line. HEAD 200. Query string, trailing slash and upper-case file name are served. POST and OPTIONS give a plain 404 problem with no stack trace. 300 requests in a row all returned 200.
* Other /.well-known/ paths (`/`, `foo`, `openid-configuration`, `security.txt.bak`, `//security.txt`, `%2e%2e/api/health`, `%3Cscript%3E`, a broken `%E0%A4%A`) all give a 404 problem: never index.html, never a 500, no other route reached, no stack trace. `/.WELL-KNOWN/…`, `/.well-known` (no slash) and `/.well-known%2fsecurity.txt` fall to the SPA, as before.
* Host, X-Forwarded-Host/Proto and Forwarded headers do not change Policy or Canonical (they come from STUDIO_PUBLIC_URL or localhost; `links.ts:11-17`).
* /trust and /trust/security at 375, 1024 and 1440: no /api request (recorded), no console errors, axe (WCAG 2.0-2.2 A/AA) clean, no sideways scroll, no duplicate ids, one h1 per page, one "Security overview" h2 on /trust. At 512 px (200 % zoom of 1024) and 320 px: no sideways scroll.
* Keyboard: the security.txt and overview links each get a visible 2 px focus outline. Enter and Space on "Print or save as PDF" each call print. In print media the button and "Back to Trust" are hidden.
* Back and Forward between /trust, /trust/security and /.well-known/security.txt keep the right page and title. Deep links (/trust/security, trailing slash, upper case) are served without sign-in.
* Claims: "SOC 2 Type II: planned, not started … We make no certification claim" overstates nothing. The AWS locations (ca-central-1, backup copy in ca-west-1) match `deploy/cdk/README.md:9,15`. Non-AWS locations say "Not confirmed yet", not a guess. Every new legal block reads "Unconfirmed: no counsel."
* `tests/check_pl5_trust_extras.ts 4596`: 22 passed, 0 failed.
