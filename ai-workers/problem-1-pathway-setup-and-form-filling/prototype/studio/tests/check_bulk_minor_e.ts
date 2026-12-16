// BULK-MINOR-E (bulk Minor lane E, screen wording; the tech lead's brief of 16 Dec): the rules of ten Minor fixes, read
// without a server: a FIX line and a fail-side line per row; each "main" line runs main 236fd5dd13's own words or
// expression (copied here) and shows it fails the same test. WIRED lines read the screen's or route's source and fail if
// it does not use the rule. No server, no database, no model call (US$0).
//   tsx --tsconfig studio/api/tsconfig.json studio/tests/check_bulk_minor_e.ts
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import * as E from "../web/src/runtime/minor-batch-e.ts";
import { recorder } from "./runtime/api.ts";

const { ok, summary } = recorder();
const at = (p: string) => readFileSync(fileURLToPath(new URL(`../${p}`, import.meta.url)), "utf8");

// ---- QA-800
{
  const own = { uploaded: "Document uploaded", "case.closed": "Case closed" };
  ok("QA-800 FIX: a case's opening lines read in words: \"Case opened\", \"Client record made\", \"Case officer assigned\"",
    E.entityLineWords("case:opened", own) === "Case opened" && E.entityLineWords("case client:added", own) === "Client record made" && E.entityLineWords("case:officer_assigned", own) === "Case officer assigned");
  ok("QA-800 FIX: any other bare-verb line reads \"<Entity>: <action>\", never \"Other change\"", E.entityLineWords("case filing:ready_to_file_reopened", own) === "Case filing: ready to file reopened", E.entityLineWords("case filing:ready_to_file_reopened", own));
  ok("QA-800 fail side: a line whose action the screen already words keeps its words; a dotted type is not this rule's (null)",
    E.entityLineWords("case document:uploaded", own) === "Document uploaded" && E.entityLineWords("case.sample-unknown-act", own) === null && E.entityLineWords("note", own) === null);
  const mainType = (action: string) => action;   // main: the line's type was the bare action, with no entity
  ok("QA-800 main: on main the opening line's type is the bare \"opened\", which the screen cannot word (fails the FIX test)", E.entityLineWords(mainType("opened"), own) === null);
  const t = at("api/src/case-notes/timeline.ts"), w = at("web/src/runtime/case-notes.tsx");
  ok("QA-800 WIRED: the timeline sends \"<entity>:<action>\" for an audit line (lineType) and the panel words it (entityLineWords)",
    /type: source === "audit" \? lineType\(r\.type, r\.entity\)/.test(t) && /action\.includes\("\."\) \|\| !entity \? action : `\$\{entity\}:\$\{action\}`/.test(t) && /entityLineWords\(l\.type, LINE_WORDS\)/.test(w));
}

process.exit(summary() ? 1 : 0);
