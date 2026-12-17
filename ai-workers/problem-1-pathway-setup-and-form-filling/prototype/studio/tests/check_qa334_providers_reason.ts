// QA-334 (bulk Minor lane I, validation and limits): the library drawer's "Who provides it when shared" editor. After
// Send with no reason the refusal shows once, on the reason box (not again in the box below), the box takes focus, and
// typing a reason clears the red at once. Static check of web/src/pages/providers-panel.tsx (no server, US$0):
//   tsx studio/tests/check_qa334_providers_reason.ts
import { readFileSync } from "node:fs";
import { join } from "node:path";

let pass = 0, fail = 0;
const ok = (name: string, c: unknown) => { c ? pass++ : fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}`); };
const src = readFileSync(join(import.meta.dirname, "../web/src/pages/providers-panel.tsx"), "utf8");
const notice = /\{msg \? <div ref=\{said\}/.test(src) ? "always" : /\{msg && !reasonError \? <div ref=\{said\}/.test(src) ? "not-reason" : "unknown";
ok("QA-334 fail case: a reason refusal is not shown a second time in the box below the editor", notice === "not-reason");
const why = /<Textarea aria-label="Why who provides it changes"[\s\S]*?\/>/.exec(src)?.[0] ?? (/<Textarea ref=\{whyBox\}[\s\S]*?\/>/.exec(src)?.[0] ?? "");
ok("QA-334 fail case: typing in the reason box clears its refusal (the red goes at once)", /onChange=\{\(e\) => \{ setReason\(e\.target\.value\); if \(reasonError\) setMsg\(null\); \}\}/.test(why));
ok("QA-334: the reason box takes focus on its refusal (a ref on the box, focused when reasonError)", /ref=\{whyBox\}/.test(why) && /reasonError\) whyBox\.current\?\.focus\(\)/.test(src));
ok("unchanged: the refusal stays tied to the box (aria-invalid, aria-describedby providers-why-error)", /aria-invalid=\{reasonError/.test(why) && /aria-describedby=\{reasonError \? "providers-why-error"/.test(why) && /id="providers-why-error"/.test(src));
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
