// QA-625 (R1.108, QA-621's suite): the sweep of who writes a client or a case, read over whole statements, not lines.
// A call split across lines (`.caseClient\n  .create(`), a renamed handle (`tx.caseClient` as `db["caseClient"]`), raw SQL
// naming the table in quotes (`INSERT INTO "case_client"`) and the migrations' own SQL (a trigger function or a DO block
// that inserts) are all found. Pure: no database, no server. Used by tests/check_qa621_persona_door_production.ts part 3
// and proved on fixtures by tests/check_bulk_minor_l.ts (QA-625).
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import ts from "typescript";

export type Source = { p: string; t: string };

/** Code without its comments (line and block), so a commented-out writer is never counted and a writer is never hidden
 *  by a comment between its parts. Strings, templates and regex literals are kept as they are (a raw SQL string is what
 *  is read): TypeScript's own printer drops the comments (review r1 Important 1: a regex strip took a "/*" inside a
 *  comment or a string, as in checklist.ts's "runs/*-…" or "*\/*", for a comment's start and hid live code after it).
 *  The parent links are set (review r2 Important 5): without them the printer rebuilds a string literal, re-quoting
 *  'INSERT INTO "case_client"' as "INSERT INTO \"case_client\"", and the SQL pattern missed it. */
const printer = ts.createPrinter({ removeComments: true });
export const withoutComments = (t: string, name = "x.ts") => printer.printFile(ts.createSourceFile(name, t, ts.ScriptTarget.Latest, true, name.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS));
/** SQL without its comments (`-- …` and block). */
export const sqlWithoutComments = (t: string) => t.replace(/\/\*[\s\S]*?\*\//g, " ").replace(/--[^\n]*/g, "");

/** A Prisma writer on a model, across lines and spaces, by dot or by bracket ("caseClient" in quotes). */
export const prismaWriter = (model: string) => new RegExp(`(?:\\.\\s*${model}|\\[\\s*["'\`]${model}["'\`]\\s*\\])\\s*\\.\\s*(?:create|createMany|createManyAndReturn|upsert)\\s*\\(`, "g");
/** Raw SQL that inserts into a table, its name bare or in double quotes, across lines. */
export const sqlInsert = (table: string) => new RegExp(`\\binsert\\s+into\\s+(?:"?public"?\\s*\\.\\s*)?"?${table}"?(?![\\w])`, "gi");

/** The files (relative to root) whose code matches any of the patterns. */
export function writersIn(src: Source[], res: RegExp[], strip: (t: string, p: string) => string = withoutComments): string[] {
  const out = new Set<string>();
  for (const { p, t } of src) { const c = strip(t, p); if (res.some((re) => { re.lastIndex = 0; return re.test(c); })) out.add(p); }
  return [...out].sort();
}

/** In migration SQL: each place that inserts into the table, named by the function whose body holds it (a trigger or
 *  other function: "fn:<name>") or, outside any function, by the migration file ("file:<path>", a DO block or a plain
 *  statement). */
export function sqlWritersOf(src: Source[], table: string): string[] {
  const out = new Set<string>();
  const fn = /create\s+(?:or\s+replace\s+)?function\s+([\w."]+)\s*\([\s\S]*?\bas\s+(\$\w*\$)([\s\S]*?)\2/gi;
  for (const { p, t } of src) {
    let rest = sqlWithoutComments(t);
    for (const m of rest.matchAll(fn)) if (sqlInsert(table).test(m[3])) out.add(`fn:${m[1].replace(/"/g, "")}`);
    rest = rest.replace(fn, " ");
    if (sqlInsert(table).test(rest)) out.add(`file:${p}`);
  }
  return [...out].sort();
}

/** Every file under dir ending in one of the extensions, as { p (relative to root), t }. */
export function readTree(root: string, dir: string, ext: string[]): Source[] {
  const walk = (d: string): string[] => readdirSync(d).flatMap((f) => { const x = join(d, f); return statSync(x).isDirectory() ? walk(x) : ext.some((e) => x.endsWith(e)) ? [x] : []; });
  return walk(join(root, dir)).map((x) => ({ p: relative(root, x), t: readFileSync(x, "utf8") }));
}
