# qa UI-proven scoring, 13 Dec (P-1009): the replayable walks behind `product/qa/ui-proven-2026-12-13.md`

Scratch-free copies of the scripts the qa lane ran on main 1624c66b80. They write the screenshots the scorecard names
(git-ignored under `product/qa/**`, so rerun them to see the images). US$0, live AI off; never on :4400.

Start a copy: `zsh studio/tools/isolated.sh qa_uip 4472 start --ttl 120 AI_LIVE=off PLATFORM_IDENTITY=local PLATFORM_SYSTEM_IDENTITY=local`,
then load the configured checkpoint (`POST /api/demo/reset {"confirm":"RESET"}`, `POST /api/demo/load {"sample":"configured"}`, as user-A).

| Script | What it does | Run |
|---|---|---|
| `audit.cjs` | one screen at 1440, 1024, 720 (1440 at 200 % zoom) and 375 px: screenshot, axe WCAG 2.2 A/AA, sideways scroll, filled buttons, targets under 24 px and primary buttons under 44 px at 375, type sizes, ids on the page, 25 Tabs with visible focus | `node audit.cjs <port> <outdir> <name> <path> [xr-actor or -] [staff actor or -] [wait selector]` |
| `journeys.cjs` | person-like walks: `trust` (PL-5, PL-14), `links` (PL-20), `casepage` (PL-1, timings), `clientq` | `CID=<case id> WP=<wp combination id> node journeys.cjs <port> <outdir> <journey> <run>` |
| `sign.cjs` | PL-13 on a phone (375 × 812, touch): code, wrong code, double tap, reload, consent, sign, pay step, second tab, broken link | `node sign.cjs <port> <outdir> <token> <client email> <run>` (token from a real Send: the setup half of `tests/check_pl13_pay_sign_mobile_browser.ts`) |
| `story.cjs` | PL-16b: Demo › Load the finished story by screens, then every country fact underneath | `node story.cjs <port> <db> <outdir> <run>` |

Raw JSON (per-width metrics, journey logs) goes to `/tmp/qa-ui-proven/full/` (`audit.cjs` creates it; run it before the others).
