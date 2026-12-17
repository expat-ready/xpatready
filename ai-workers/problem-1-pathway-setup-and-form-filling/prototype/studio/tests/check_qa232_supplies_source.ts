// QA-232 (bulk Minor lane I, validation and limits): "Change the facts it supplies…" checks each official line's Source
// on its own field before Send (web/src/pages/supplies-source.ts), with the contract's rule and words, so the prefilled
// "IMM 5484, page " is refused on the Source box, never at the panel's foot after a round trip. The panel marks the
// card's Source box invalid with the message and moves focus to it (supplies-panel.tsx, data-supplies-source-error).
// Pure check: no server, no database, no model call (US$0).
//   tsx studio/tests/check_qa232_supplies_source.ts
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { SuppliesBody } from "../contracts/document-supplies.ts";
import { sourceProblem } from "../web/src/pages/supplies-source.ts";

let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { c ? pass++ : fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 200)}` : ""}`); };
const server = (source: string) => { const r = SuppliesBody.safeParse({ reason: "A reason in words (Sample)", facts: [{ fact: "person.passport_number", source, quote: "The passport page shows its number.", readOn: "2026-12-01" }] }); return r.success ? null : r.error.issues.find((i) => i.path.includes("source"))?.message ?? null; };

// Review r1 Important: the soft hyphen and zero-width cases the server cleans, and a source over its 120 characters.
for (const s of ["IMM 5484, page ", "IMM 5484 (05-2026)", "  ", "IMM 5484 (05-2026), page 1", "IMM 5484, p. 2", "Page 3 of the guide", "IMM 5484, pa\u00ADge 1", "IMM 5484, page\u200B1", `IMM 5484, page 1 ${"x".repeat(120)}`]) {
  ok(`QA-232: the panel's rule says what the server says for "${s}"`, sourceProblem(s) === server(s), { panel: sourceProblem(s), server: server(s) });
}
ok("QA-232 fail case: the prefill \"IMM 5484, page \" is refused before Send, naming the page", (sourceProblem("IMM 5484, page ") ?? "").includes("page of the official words"));
const panel = readFileSync(join(import.meta.dirname, "../web/src/pages/supplies-panel.tsx"), "utf8");
ok("QA-232: the panel checks each line's source with that rule before it calls the server", /sourceProblem\(/.test(panel) && panel.indexOf("sourceProblem(") < panel.indexOf("await api<{ warnings"));
ok("QA-232 (review r1): a source over 120 characters is refused on its box too", (sourceProblem(`IMM 5484, page 1 ${"x".repeat(120)}`) ?? "").includes("120"));
ok("QA-232 (review r1 Nit 2): the Source box's message sits outside its label, so it is read once (as its description)", /data-supplies-source \/>\s*<\/label>\s*\{c\.sourceError/.test(panel));
ok("QA-232: the Source box carries its own message (aria-invalid, aria-describedby) and takes focus", /data-supplies-source-error/.test(panel) && /aria-invalid=\{c\.sourceError/.test(panel) && /\.focus\(\)/.test(panel));
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
