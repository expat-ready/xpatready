// QA-923 (UX · Minor, found by qa's PL-13 walk on main 61c5ced20; product/qa/BUGS.md): a client who pays from the signing
// link's Pay step (FO-6j) comes back from the card page to the pay link's return page, which shows the neutral "This
// payment link no longer shows an invoice." instead of "The invoice is settled…", because only the pay link's own page
// marks the tab as started (markStarted in web/src/modules/client-money/pay/pay-page.tsx); the signing page's Pay does not.
// Fails today, passes when fixed. It runs PL-13's phone walk with the finding scored (QA923=1). Same arguments:
//   zsh studio/tools/isolated.sh qa_923 4472 start --ttl 30 PLATFORM_IDENTITY=local && trap 'zsh studio/tools/isolated.sh qa_923 4472 stop' EXIT && npx tsx --tsconfig studio/api/tsconfig.json studio/tests/qa/check_qa923_sign_pay_return_words.ts 4472 xr_studio_qa_923
import { spawnSync } from "node:child_process";
import { join } from "node:path";
const r = spawnSync(process.execPath, [...process.execArgv, join(import.meta.dirname, "..", "check_pl13_pay_sign_mobile_browser.ts"), ...process.argv.slice(2)], { stdio: "inherit", env: { ...process.env, QA923: "1" } });
process.exit(r.status ?? 1);
