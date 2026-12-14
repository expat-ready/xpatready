// QA-1190 (qa milestone M3-UI round 5, 14 Dec; PL-2): the one command's words are not the board's words. Fails today
// (main 3bc0a01d7), passes when fixed. Static, no copy needed:  node tests/qa/check_qa1190_golden_words.cjs
//   1. tools/demo-golden.sh prints the valued stages by key ("CONSULT, ENGAGED, PROPOSAL, QUALIFIED") while the pipeline
//      the presenter opens next names them "Consult, Engaged, Fees discussed, Qualified": the check's list must carry the
//      stage's name (demo-golden-check.ts reads p.stage.key).
//   2. with no copy on the port, curl's own line ("curl: (7) Failed to connect …") prints before "refused: no demo copy
//      answers on :<port>": the first curl must not print its error (-s without -S, or 2>/dev/null).
const fs = require("fs"), path = require("path");
const S = path.resolve(__dirname, "../..");
const check = fs.readFileSync(path.join(S, "api/src/demo-golden-check.ts"), "utf8");
const sh = fs.readFileSync(path.join(S, "tools/demo-golden.sh"), "utf8");
let bad = 0; const r = (ok, t) => { console.log(`${ok ? "PASS" : "FAIL"}  ${t}`); if (!ok) bad++; };
r(!/valuedStages = \[\.\.\.new Set\([^;]*\.map\(\(p\) => p\.stage\.key\)/.test(check), "QA-1190 (1): the command names the valued stages as the board does (not stage keys such as PROPOSAL)");
const first = sh.split("\n").find((l) => l.includes("$BASE/demo/golden\"")) || "";
r(!/curl -sS\b/.test(first) || /2>\s*\/dev\/null/.test(first), "QA-1190 (2): the refusal on a port with no copy is one plain line (no curl error line before it)");
process.exit(bad ? 1 : 0);
