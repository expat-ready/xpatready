# OWASP ZAP baseline scan of staging, 12 Dec 2026 (SEC-2; DD-1, CR-741; P-999 security pack)

Filed by the SEC-2 evidence lane, cloud, Opus 5.5 medium, US$0. The workflow is `.github/workflows/zap-baseline.yml`, merged in #6460 (merge commit 03fab673549831a4976b684e4ac3e4d898cf84a7, 12 Dec 02:07 UTC); its technology gate note is `design/tech-gate-zap-baseline-2026-12-11.md`.

## The run
* **Run:** [48917211551](https://github.com/expat-ready/xpatready/actions/runs/48917211551), started by hand on main at 9ef2cc8e10438fadd91dfe3851c4218fa1af02b2, 12 Dec 2026 02:07:30 UTC (07:37 IST). The scan job ran 02:07:42–02:10:13 UTC. Both jobs succeeded.
* **Target:** the repository variable `STAGING_URL` = `https://app.staging.lab.expatready.com`. Staging is served in domain mode (load balancer, self-signed certificate, PF-8b F3), not behind CloudFront (edge mode, PF-8cf); see the note under the triage.
* **What ran:** ZAP 2.17.1 (`ghcr.io/zaproxy/zaproxy@sha256:d0fa70b1d435b883ed66ab97f8b50a5406dc75e9fbaeef80a8884293c8f9437c`) via zaproxy/action-baseline v0.15.0, `zap-baseline.py -t <target> -j`: the classic spider plus the AJAX spider, then passive rules only. It was unauthenticated, so it saw only what a stranger sees: the public pages and their assets. It attacked nothing and changed no data.
* **Deploys:** no deploy run was open at the start, and the after-scan check raised no "a deploy started during this scan" warning. The report stands as is.
* **Reports:** the HTML, JSON and Markdown reports are the run's artifact `zap-baseline-48917211551-1` (ID 16591333175, 33,967 bytes). GitHub keeps it under the repository's artifact retention; download it from the run page.
* **How this summary was made:** this lane's network does not reach GitHub's artifact store, so the alert list below is read from the scan job's log (job 150447140206). That log holds ZAP's own per-rule result lines, the same alerts and URLs as `report_md.md`.
  * The baseline log does not print risks. Each alert's risk is read from that rule's source in zaproxy/zap-extensions at 035a75e27311e84c68c669cbfddaf1e564464c74 (11 Dec 2026), in `addOns/pscanrules*/src/main/java`. The add-on version inside the pinned image may differ slightly.
  * The run page's job summary prints the risk of each alert straight from the JSON report; check it there before quoting a risk outside this pack.

## Result
**37 URLs** (the site root is counted with and without the trailing slash, so a 5-URL alert can list 4 paths). **FAIL-NEW 0, WARN-NEW 11, INFO 0, IGNORE 0, PASS 57.** By risk: **High 0, Medium 2, Low 5, Informational 4.**

| Risk | Alert (ZAP rule id) | URLs | Where (paths) | Triage |
|---|---|---|---|---|
| **Medium** | Content Security Policy (CSP) Header Not Set (10038) | 5 | `/`, `/pricing`, `/robots.txt`, `/sitemap.xml` | **Row SEC-2a.** Fixed by DD-1a part (1) (CSP through helmet; no global CSP on main today). SEC-2a is the staging re-scan that proves it. |
| **Medium** | Missing Anti-clickjacking Header (10020) | 5 | `/`, `/pricing`, `/robots.txt`, `/sitemap.xml` | **Row SEC-2b.** Fixed by DD-1a part (1) (`frame-ancestors` in the CSP). The edge also leaves out X-Frame-Options on purpose, because FO-2's web form is framed on a firm's site (`deploy/cdk/lib/edge.ts`). So the answer is a per-route `frame-ancestors`, not a blanket DENY. SEC-2b is the re-scan proof. |
| Low | Strict-Transport-Security Header Not Set (10035) | 5 | `/`, `/assets/*.css`, favicon, `/robots.txt`, `/sitemap.xml` | Covered by DD-1a part (1) (HSTS on outside a local copy). The CloudFront headers policy also sets it in edge mode. No new row. |
| Low | X-Content-Type-Options Header Missing (10021) | 5 | `/`, `/assets/*.css`, `/brand/favicon-dark.svg`, `/robots.txt`, `/sitemap.xml` | Helmet's defaults set `nosniff` (DD-1a); the edge policy sets it too. No new row. |
| Low | Server Leaks Information via "X-Powered-By" (10037) | 5 | as above | Express's default header. Helmet's defaults remove it (DD-1a); the edge policy removes it too. No new row. |
| Low | Permissions Policy Header Not Set (10063) | 5 | `/`, `/pricing`, `/robots.txt`, `/sitemap.xml` | Not in helmet's defaults. Noted for DD-1a's PR to decide; no row (Low). |
| Low | Cross-Origin-Embedder-Policy Header Missing or Invalid (90004) | 9 | `/`, `/robots.txt`, `/sitemap.xml` | Site-isolation hardening; COEP `require-corp` would block cross-origin embeds the app may need. Noted for DD-1a; no row (Low). |
| Info | Re-examine Cache-control Directives (10015) | 5 | `/`, `/api/public/plans`, `/robots.txt`, `/sitemap.xml` | Public, non-personal answers; no action. |
| Info | Storable and Cacheable Content (10049) | 6 | `/`, `/assets/*.css`, favicon, `/robots.txt` | Public static content, cacheable by design; no action. |
| Info | Information Disclosure - Suspicious Comments (10027) | 1 | `/assets/index-*.js` (the built bundle) | A word such as "TODO" or "admin" in third-party bundled code. The minified bundle holds no secrets (the push guard and gitleaks cover secrets); no action. |
| Info | Modern Web Application (10109) | 5 | `/`, `/pricing`, … | Tells ZAP to use the AJAX spider, which the workflow already does (`-j`); no action. |

**Passed (57 rules):** among them, no cookie seen lacks Secure, HttpOnly or SameSite (the public pages may set none); there are no vulnerable JS libraries (Retire.js), no PII, private IP, debug error or source-code disclosure, no mixed content, no CSRF-token gap on forms seen, and no polyfill-domain script. The full list is in the artifact.

## Triage summary
* **High:** none. **Medium:** two, each with a row, SEC-2a and SEC-2b (BACKLOG). Both are fixed by the open row DD-1a (helmet: CSP with `frame-ancestors`, HSTS, nosniff, no X-Powered-By). This scan shows on staging, independently, what DD-1a's local header check will show on a fresh copy ("fails on today's main").
* **Domain mode and edge mode:** staging runs in domain mode. In edge mode, CloudFront's response-headers policy (`deploy/cdk/lib/edge.ts`) adds HSTS and nosniff and removes X-Powered-By and Server. So three of the five Lows are already answered for an edge deploy. CSP and anti-clickjacking are deliberately left to the app there, so the two Mediums need DD-1a in either mode.
* **Scope limit:** unauthenticated and passive. No staff, case or client-link page was seen, because they need sign-in. An authenticated scan (ZAP's auth header) or an active scan would be a new row and a new gate note, if the tech lead wants one.
* **Carried nit (the next workflow change):** stamp the scan's start time before the open-deploy query, not after it. The fresh reviewer and Copilot both raised this on #6460, and the Lead read accepted leaving it. The window is a second or two, and it did not matter on this run.
* **Re-run:** Actions → zap-baseline → Run workflow on main, once DD-1a is deployed to staging (rows SEC-2a and SEC-2b). Do not run it in the same minutes as SEC-3's k6 load test.

Legal and compliance points: none here. The SOC 2 gap list's CC6.6 and CC7.1 point ahead to DD-1's ZAP baseline, and this page is that evidence. Linking it from CC7.1 is a later records edit. The PIA does not cite it (Unconfirmed: no counsel).

## Re-scan, 13 Dec 2026 (SEC-2a, SEC-2b; after DD-1a)
* **Run:** [49089724668](https://github.com/expat-ready/xpatready/actions/runs/49089724668), started by hand on main at 1624c66b80184a60542c74b8ef958a03ff443ff0 by the Founder desk (a lane cannot start a workflow, P-911). Scan job 151004909723 ran 09:11:10–09:13:36 UTC; both jobs succeeded. Same target, image and options as above. The report is the run's artifact `zap-baseline-49089724668-1`.
* **Staging:** deploy run 49087621304 (1624c66b8) staging success 08:51:39 UTC; DD-1a (#6514, ba79a4b00) is in it. No deploy run was open at the start, and none was created during the scan (deploy runs read at 09:15 UTC: the newest was created 08:32:36 UTC).
* **Try 1** (run 49087616954, 08:32 UTC) did not scan: its guard skipped it while deploy runs 49087436911 and 49087621304 were open ("2 deploy run(s) still open: no scan this time").
* **Result:** 37 URLs. FAIL-NEW 0, WARN-NEW 7, INFO 0, IGNORE 0, PASS 61.
  * `PASS: Content Security Policy (CSP) Header Not Set [10038]`: **SEC-2a's Medium is gone.**
  * `PASS: Anti-clickjacking Header [10020]`: **SEC-2b's Medium is gone** (SEC-2b's framing check follows in its own PR).
  * Gone with them: 10035 (HSTS), 10021 (nosniff), 10037 (X-Powered-By), all fixed by DD-1a's helmet.
  * Still there, as triaged above: 10063 Permissions Policy (Low, 5), 90004 COEP (Low, 9), 10015, 10049, 10027, 10109 (Info).
  * **New: `CSP: Wildcard Directive [10055]` x 8** on `/`, `/robots.txt`, `/sitemap.xml` (the root twice). Its risk is Medium in ZAP's source (`ContentSecurityPolicyScanRule.buildWildcardAlert`, `Alert.RISK_MEDIUM`; zaproxy/zap-extensions main, read 13 Dec 2026). It appears now because a CSP exists at all. The likely directive is DD-1a's `frame-src 'self' blob: https:` (any https site may be framed by our pages; the signing provider's page needs one host). This is not confirmed: the log does not name the directive, and this lane cannot reach the artifact store. Read the alert's "Other info" in the run's report. **Triage:** a question for the tech lead on #6800 (recommendation: a new row that narrows `frame-src` to the signing provider's host); no row yet.
