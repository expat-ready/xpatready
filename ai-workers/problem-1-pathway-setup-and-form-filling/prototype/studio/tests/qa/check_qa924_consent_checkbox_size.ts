// QA-924 (Minor · WCAG 2.2 SC 2.5.8 target size, found by qa's PL-13 walk on main 61c5ced20; Lead 70's answer on #6024;
// product/qa/BUGS.md): on the client's signing page (/sign/:token), step "Agree to sign electronically", the consent
// checkbox (`input[type=checkbox]`, `size-5` in web/src/modules/front-office/public-sign/sign-page.tsx) is drawn 20 × 20 px
// at 375×812; it passes WCAG 2.2 AA only by the spacing exception, while PL-13 asks every target ≥ 24 px.
// Fails today, passes when fixed. It runs PL-13's phone walk with the finding scored (QA924=1). Same arguments:
//   zsh studio/tools/isolated.sh qa_924 4473 start --ttl 30 PLATFORM_IDENTITY=local && trap 'zsh studio/tools/isolated.sh qa_924 4473 stop' EXIT && npx tsx --tsconfig studio/api/tsconfig.json studio/tests/qa/check_qa924_consent_checkbox_size.ts 4473 xr_studio_qa_924
import { spawnSync } from "node:child_process";
import { join } from "node:path";
const r = spawnSync(process.execPath, [...process.execArgv, join(import.meta.dirname, "..", "check_pl13_pay_sign_mobile_browser.ts"), ...process.argv.slice(2)], { stdio: "inherit", env: { ...process.env, QA924: "1" } });
process.exit(r.status ?? 1);
