// QA-1309 (FILM-CONSOLE): the console's film words, pure (web/src/modules/system/film-words.ts). Recording on: no
// "Stand-in", no "(SA-…)" requirement id, no "Sample:" aside; recording off: every word as the API sends it.
//   tsx --tsconfig api/tsconfig.json tests/check_qa1309_film_words.ts   (from studio/)
import { filmIntegration, filmReason, FILM_STAND_IN } from "../web/src/modules/system/film-words.ts";
import type { IntegrationItem } from "../web/src/modules/system/integrations-contract.ts";

let failed = 0;
const ok = (name: string, pass: boolean, detail?: unknown) => { if (!pass) failed++; console.log(`${pass ? "PASS" : "FAIL"}  ${name}${pass ? "" : `  (${JSON.stringify(detail)})`}`); };
const row = (over: Partial<IntegrationItem>): IntegrationItem => ({ service: "x", label: "X", state: "STAND_IN", stateWords: "Stand-in on this copy", stale: false,
  facts: { adapter: "Local sign-in stand-in" }, checkedAt: null, lastSuccessAt: null, lastError: null,
  whatToDo: "This copy uses a stand-in, so nothing reaches the real service. That is expected on a local or demo copy; on a test or live server, tell the engineer.", ...over });

const seedDomains = "Go-live value (SA-12-28). Sample: the company's own domains are not named yet.";
const seedLogout = "Go-live value (SA-12-28): 60 minutes idle, 12 hours absolute, enforced.";
ok("recording on: the domains seed reads \"Go-live value.\"", filmReason(seedDomains, true) === "Go-live value.", filmReason(seedDomains, true));
ok("recording on: the auto-logout seed keeps its values", filmReason(seedLogout, true) === "Go-live value: 60 minutes idle, 12 hours absolute, enforced.", filmReason(seedLogout, true));
ok("recording off: reasons as stored", filmReason(seedDomains, false) === seedDomains && filmReason(seedLogout, false) === seedLogout);
ok("a staff member's own reason is unchanged while recording", filmReason("Added the Toronto office's domain.", true) === "Added the Toronto office's domain.");
ok("a reason that is only an aside is kept rather than emptied", filmReason("Sample: nothing yet.", true) === "Sample: nothing yet.");

const s = filmIntegration(row({}), true);
ok("recording on: a stand-in row reads the film's words", s.stateWords === FILM_STAND_IN.state && s.whatToDo === FILM_STAND_IN.whatToDo && s.facts.adapter === "Local demo sign-in", s);
ok("recording on: the billing adapter is named plainly", filmIntegration(row({ facts: { adapter: "Billing stand-in (no card is charged)" } }), true).facts.adapter === "Demo billing (no card is charged)");
ok("recording on: an unknown stand-in adapter still loses the word", filmIntegration(row({ facts: { adapter: "Queue stand-in" } }), true).facts.adapter === "Queue (demo)");
ok("recording on: a stale row keeps its out-of-date words", filmIntegration(row({ stale: true, whatToDo: "The checks have stopped." }), true).whatToDo === "The checks have stopped.");
ok("recording on: a Working row is unchanged but for its facts", JSON.stringify(filmIntegration(row({ state: "WORKING", stateWords: "Working", whatToDo: null, facts: { adapter: "Stripe" } }), true)) === JSON.stringify(row({ state: "WORKING", stateWords: "Working", whatToDo: null, facts: { adapter: "Stripe" } })));
const off = row({});
ok("recording off: the row is returned as it came", filmIntegration(off, false) === off);
console.log(failed ? `FAIL  ${failed}` : "PASS  all");
process.exit(failed ? 1 : 0);
