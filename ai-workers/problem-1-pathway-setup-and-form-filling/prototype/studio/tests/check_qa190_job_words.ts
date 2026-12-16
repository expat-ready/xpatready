// QA-190 (MINOR-BATCH-C1; C3.2, C11.14 · PRODUCT §4 no codes): the AI field-map page's recommendation button names the
// field in words, never its key (web/src/pages/job-words.ts, which web/src/pages/job.tsx uses on the button; the button
// wraps at 400 px). The engine's own recommendations for a new definition and a reuse, put into words. Pure (US$0).
//   tsx studio/tests/check_qa190_job_words.ts
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { recommendationWords, shortName } from "../web/src/pages/job-words.ts";

let fails = 0;
const ok = (l: string, c: boolean, info?: unknown) => { if (!c) fails++; console.log(`${c ? "PASS" : "FAIL"}  ${l}${c ? "" : "  " + JSON.stringify(info ?? "").slice(0, 300)}`); };
const meanings = { "person.applying_from_country": "Country or territory the person applies from (IMM 1294, Question 4).", "person.citizenship": "Country of citizenship." };
const create = recommendationWords("Create person.applying_from_country as a new definition", meanings);
ok("QA-190: a new definition's button names the field, no key", create === 'Create "Country or territory the person applies from" as a new definition', create);
const near = recommendationWords("Create person.applying_from_country, unless it means the same as person.citizenship", meanings);
ok("QA-190: both fields of 'unless it means the same as' are named", near === 'Create "Country or territory the person applies from", unless it means the same as "Country of citizenship"', near);
const unknown = recommendationWords("Reuse person.marital_status_previous", {});
ok("QA-190: a key the page has no meaning for reads as its last part in words", unknown === 'Reuse "marital status previous"' && !/person\./.test(unknown), unknown);
ok("QA-190: a long meaning is cut to a short name", shortName("x".repeat(30) + " " + "y".repeat(40)).length <= 61);
const page = readFileSync(join(import.meta.dirname, "..", "web", "src", "pages", "job.tsx"), "utf8");
const button = /<Button size="sm" data-accept[^>]*>/.exec(page)?.[0] ?? "";
ok("QA-190: job.tsx's Accept button shows these words and wraps (no 400 px push sideways)", /recommendationWords\(rec\.text/.test(page) && /whitespace-normal/.test(button), button);
console.log(fails ? `${fails} failed` : "all passed");
process.exit(fails ? 1 : 0);
