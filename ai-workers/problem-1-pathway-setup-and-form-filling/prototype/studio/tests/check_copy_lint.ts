// UI-BAR-ENFORCE item 1 (R1.80; founder via desk 3, 17 Dec): tools/copy-lint.mjs reads the words a person sees in
// web/src and fails on "Sample" shown with no recording-mode switch, an example.com address, an internal code (QA-, PF-,
// P-n, R1.n) and the deny-list's untrue advice ("Sign in again" on billing), beyond its dated allow-list of main's
// findings. Each rule fails on a planted case in a studio-shaped copy (COPY_ROOT) and passes its look-alike that is
// code, not words; an allow-listed file that gains a finding fails, and one that loses one fails until its line is
// lowered; the head passes. No server, no database, no model call (US$0).
//   tsx --tsconfig api/tsconfig.json tests/check_copy_lint.ts
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const STUDIO = join(dirname(fileURLToPath(import.meta.url)), "..");
const LINT = join(STUDIO, "tools", "copy-lint.mjs");
let pass = 0, failed = 0;
const ok = (name: string, cond: boolean, detail?: unknown) => { if (cond) pass++; else failed++; console.log(`${cond ? "PASS" : "FAIL"}  ${name}${cond || detail === undefined ? "" : ` — ${JSON.stringify(detail)}`}`); };

const copy = mkdtempSync(join(tmpdir(), "copy-lint-"));
const run = (files: Record<string, string>, only = "-") => {
  rmSync(join(copy, "web"), { recursive: true, force: true });
  for (const [f, text] of Object.entries(files)) { mkdirSync(dirname(join(copy, f)), { recursive: true }); writeFileSync(join(copy, f), text); }
  const r = spawnSync(process.execPath, [LINT], { cwd: STUDIO, encoding: "utf8", env: { ...process.env, COPY_ROOT: copy, COPY_ALLOW_ONLY: only } });
  return { code: r.status, out: `${r.stdout}${r.stderr}` };
};
const page = (body: string, head = "") => `${head}\nexport function P() {\n  return ${body};\n}\n`;
const one = (path: string, text: string) => run({ [path]: text });

try {
  // Rule: sample
  ok("copy lint fail: a planted unconditional \"Sample\" label fails", one("web/src/pages/a.tsx", page(`<p>Names are Sample until the expert confirms.</p>`)).code === 1);
  ok("copy lint fail: \"(Sample)\" in a shown attribute (hint=) fails", one("web/src/pages/a.tsx", page(`<Field hint="14 days (Sample)." />`)).code === 1);
  ok("copy lint pass: \"Sample\" in a component that reads recording mode passes", one("web/src/pages/a.tsx", `import { useRecording } from "@/lib/demo-chrome";\nexport function P() {\n  const r = useRecording();\n  return r ? null : <p>Sample</p>;\n}\n`).code === 0);
  ok("copy lint pass: a comparison (status === \"Sample\"), a comment and lower-case \"sample\" pass", one("web/src/pages/a.tsx", page(`<p>{s === "Sample" ? "x" : "Load the sample"}</p>`, `// Wording Sample (P-12, QA-3)`)).code === 0);
  ok("copy lint fail (review r1 I2): the word recording only in a comment or a string does not switch the rule off", one("web/src/pages/a.tsx", `export function P() {\n  // not a recording page\n  const w = "recording";\n  return <p title={w}>Sample</p>;\n}\n`).code === 1);
  ok("copy lint fail (review r1 I3): words in any prop not on the code list (body=, value=, content=, sub=) are read", ["<Notice body=\"Fees are Sample\" />", "<Input value=\"you@example.com\" />", "<Tip content=\"Done (P-112)\" />", "<Row sub=\"Names are Sample\" />"].every((c) => one("web/src/pages/a.tsx", page(c)).code === 1));
  ok("copy lint fail (review r1 I3): toast.error(...) is words, not a console call (the deny-list on billing)", one("web/src/modules/platform/saas/billing-page.tsx", `export const f = () => toast.error("Sign in again to pay.");\n`).code === 1);
  ok("copy lint pass (review r1 I3, Nit 1): console.error, a code prop (variant=, data-x=) and a fetch template's first part are code", one("web/src/pages/a.tsx", page(`<B variant="Sample" data-x="P-1" onClick={() => { console.error("Sample QA-1"); void fetch(\`/api/R1.2/\${id}\`); }} />`)).code === 0);
  // Rule: example
  ok("copy lint fail: a planted name@example.com placeholder fails", one("web/src/pages/a.tsx", page(`<Input placeholder="name@example.com" />`)).code === 1);
  ok("copy lint fail: an example.org link in words fails", one("web/src/pages/a.tsx", page(`<p>{\`Go to https://example.org/\${x}\`}</p>`)).code === 1);
  // Rule: code
  ok("copy lint fail: a planted decision code in words (P-112) fails", one("web/src/pages/a.tsx", page(`<li>Structure <Pill>x</Pill> (P-112)</li>`)).code === 1);
  ok("copy lint fail: QA-, PF- and R1.n in words fail", ["QA-1110", "PF-19b", "R1.80"].every((c) => one("web/src/pages/a.tsx", page(`<p>{"Done (${c})."}</p>`)).code === 1));
  ok("copy lint pass: ids the code reads ({ rows: [\"R1.26\"] }, { id: \"P-12\" }, sentenceRows) pass", one("web/src/a.ts", `export const C = { id: "P-12", rows: ["R1.26"], sentenceRows: ["R1.4"], words: "Win the client" };\n`).code === 0);
  ok("copy lint pass: a class list and a route are code (className, to)", one("web/src/pages/a.tsx", page(`<Link className="P-1 x" to="/R1.2">Go</Link>`)).code === 0);
  // Rule: deny
  ok("copy lint fail: \"Sign in again\" on a billing page fails (the deny-list)", one("web/src/modules/platform/saas/billing-page.tsx", page(`<Notice title="Payment failed">Sign in again to pay.</Notice>`)).code === 1);
  ok("copy lint pass: \"Sign in again\" where it is true (a session page) passes", one("web/src/modules/platform/signed-in-elsewhere.tsx", page(`<Button>Sign in again here</Button>`)).code === 0);
  ok("copy lint fail: the reason names the rule and the file:line", /billing-page\.tsx:\d+ {2}\[deny\] Sign in again/.test(one("web/src/modules/platform/saas/billing-page.tsx", page(`<p>Sign in again.</p>`)).out));
  // The allow-list: exact counts per file and rule, the list only shrinks.
  const listed = "web/src/pages/review-items.tsx";
  const real = readFileSync(join(STUDIO, listed), "utf8");
  ok("copy lint pass: an allow-listed file as on main passes", run({ [listed]: real }, listed).code === 0);
  ok("copy lint fail: an allow-listed file that gains one \"Sample\" fails", run({ [listed]: `${real}\nexport const More = () => <p>Sample</p>;\n` }, listed).code === 1);
  const fewer = run({ [listed]: "export const x = 1;\n" }, listed);
  ok("copy lint fail: an allow-listed file that loses its findings fails until its line is lowered", fewer.code === 1 && /allow-list line now lower/.test(fewer.out), fewer.out.slice(-300));
  // The head
  const head = spawnSync(process.execPath, [LINT], { cwd: STUDIO, encoding: "utf8" });
  ok("copy lint pass: the head has no finding off the dated allow-list", head.status === 0, head.stdout.slice(-600));
} finally {
  rmSync(copy, { recursive: true, force: true });
}
console.log(`\n${pass} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
