// BULK-MINOR-L (bulk Minor lane L, runtime and engine; Founder desk 2's brief of 17 Dec): the rules of the lane's Minor
// fixes, read without a server: a FIX line and a fail-side line per row; each "main" line runs main 9787a65dd2's own
// expression (copied here) and shows it fails the same test. WIRED lines read the screen's or route's source and fail if
// it does not use the rule. No server, no database, no model call (US$0).
//   tsx --tsconfig studio/api/tsconfig.json studio/tests/check_bulk_minor_l.ts
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import * as L from "../web/src/runtime/minor-batch-l.ts";
import { recorder } from "./runtime/api.ts";

const { ok, summary } = recorder();
const at = (p: string) => readFileSync(fileURLToPath(new URL(`../${p}`, import.meta.url)), "utf8");

// ---- QA-243
{
  const mainAgentView = (c: unknown) => String(c); // main: questionnaire.tsx shown() joined p.country as stored
  ok("QA-243 FIX: a lower-case stored country reads \"Canada\", as in the employer drawer", L.countryWords("canada") === "Canada" && L.countryWords(" canada ") === "Canada", L.countryWords("canada"));
  ok("QA-243 fail side: a country already written with capitals is kept as written; nothing is not a word", L.countryWords("Netherlands, The") === "Netherlands, The" && L.countryWords("USA") === "USA" && L.countryWords(undefined) === "" && L.countryWords(7) === "");
  ok("QA-243 main: the Agent view's expression gives \"canada\" (lower case), so the line above fails on main", mainAgentView("canada") !== "Canada");
  const q = at("web/src/runtime/questionnaire.tsx"), e = at("web/src/runtime/employer.tsx");
  ok("QA-243 WIRED: the Agent view's address and the employer drawer's address both use countryWords", /p\.postal_code, countryWords\(p\.country\)\]/.test(q) && /countryWords\(a\.country\)\]/.test(e));
}

summary();
