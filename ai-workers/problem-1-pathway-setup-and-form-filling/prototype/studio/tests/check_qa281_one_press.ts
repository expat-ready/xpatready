// QA-281 (MINOR-BATCH-C1; C3 preview, EXPERIENCE): a double click on "Download the checked PDF" sends one request, not two:
// the guard (web/src/lib/one-press.ts) holds before the first await, where React state applies only after a render.
// Two presses in the same tick, then a press after the first ended; and preview.tsx's button uses it. Pure (US$0).
//   tsx studio/tests/check_qa281_one_press.ts
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { onePress } from "../web/src/lib/one-press.ts";

let fails = 0;
const ok = (l: string, c: boolean, info?: unknown) => { if (!c) fails++; console.log(`${c ? "PASS" : "FAIL"}  ${l}${c ? "" : "  " + JSON.stringify(info ?? "").slice(0, 300)}`); };
let requests = 0;
const fetchPdf = async () => { requests++; await new Promise((r) => setTimeout(r, 20)); };
const press = onePress();
const [a, b] = await Promise.all([press(fetchPdf), press(fetchPdf)]); // a double click: both land before the first ends
ok("QA-281: a double click sends one request", requests === 1 && a === true && b === false, { requests, a, b });
await press(fetchPdf);
ok("QA-281 control: a later press, once the first ended, downloads again", requests === 2, { requests });
await press(async () => { throw new Error("404"); }).catch(() => null);
await press(fetchPdf);
ok("QA-281 control: a press that failed does not hold the button", requests === 3, { requests });
const page = readFileSync(join(import.meta.dirname, "..", "web", "src", "pages", "preview.tsx"), "utf8");
ok("QA-281: preview.tsx's download goes through the guard", /React\.useRef\(onePress\(\)\)/.test(page) && /press\.current\(fetchPdf\)/.test(page) && !/if \(saving\) return/.test(page));
console.log(fails ? `${fails} failed` : "all passed");
process.exit(fails ? 1 : 0);
