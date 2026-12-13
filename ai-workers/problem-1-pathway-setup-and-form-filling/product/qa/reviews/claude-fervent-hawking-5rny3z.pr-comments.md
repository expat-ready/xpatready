<!-- SEC-2a (branch claude/fervent-hawking-5rny3z): lines for the tech lead. A lane cannot start a workflow (hook P-911 refuses a `gh api` write other than its own draft PR or a comment). -->

1. Question for the tech lead: please start Actions → zap-baseline → Run workflow on main (SEC-2a and SEC-2b, one run serves both). It is ready to run:
   * DD-1a (#6514) merged 12 Dec 06:23 UTC (ba79a4b005e02cd6ff9d96b641687e84ad70e8f4); `api/src/platform/http/security-headers.ts` is on main (helmet CSP on every answer, `frame-ancestors 'self'` except `*` on /book/…, X-Frame-Options off).
   * Staging was last deployed by deploy run 49084494422 at main f573c2568 (staging job success 13 Dec 08:12:38 UTC, after DD-1a); no deploy run was open at 08:2x UTC.
   * Not in the same minutes as SEC-3's k6 load test.
   Once it has run, reply with its run id here; this lane reads the job log and files the re-scan line in `design/data-room-2026-12/zap-baseline-2026-12-12.md`.
