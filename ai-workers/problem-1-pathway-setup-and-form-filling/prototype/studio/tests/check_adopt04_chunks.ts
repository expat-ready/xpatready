// ADOPT-04 (CR-869; R1.80 anchor): the web app is split per page (React's own lazy and Suspense, web/src/modules.tsx
// `lazyPage`), so the client portal's and the public pages' first load never carries a staff page. This check builds the
// web app with Vite's JavaScript API into a temporary folder (manifest on; web/dist and vite.config.ts untouched) and reads
// the build's manifest (which chunk loads which, by static imports) with the build's own list of modules in each chunk
// (Vite 8 drops a page's manifest key when the page is also imported eagerly, so the manifest alone would miss it):
//   1 every page the source loads with lazyPage (each routes.tsx, App.tsx) is found, and planed: portal (src/modules/portal/),
//     public (PUBLIC_PAGES below) or staff (every other);
//   2 no staff page is in, or statically loaded with, the first load (index.html's entry) or any portal or public page's
//     chunk: a staff page imported eagerly from the portal fails here, naming both files;
//   3 the first load (index.html's entry chunk) holds, of src/pages, src/runtime and src/modules, only each module's routes.tsx and
//     the files in ENTRY_ALLOW: a page imported eagerly, however it is written, fails here (review r1 I1);
//   4 the rule itself fails on a synthetic build where a portal page imports a staff page, or shares its chunk, or the entry
//     holds a page;
// and prints the portal's first load (its home page's chunks with the entry's) next to the whole app's JavaScript.
// Mutation proof (by hand, in the PR): add `import "@/modules/front-office/sales/leads-page"` to portal/home-page.tsx → exit 1.
// US$0, no browser, no database, ~3 s.   tsx studio/tests/check_adopt04_chunks.ts
import { mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative, resolve } from "node:path";
import { gzipSync } from "node:zlib";
import { build } from "vite";

type Chunk = { file: string; src?: string; isEntry?: boolean; isDynamicEntry?: boolean; imports?: string[] };
type Manifest = Record<string, Chunk>;
/** A built chunk: its file and the source modules inside it (paths relative to web/, as "src/…"). */
type Built = { file: string; modules: string[] };
type Plane = "staff" | "portal" | "public";

const STUDIO = join(import.meta.dirname, ".."), WEB = join(STUDIO, "web");

/** The pages anyone may open without a staff sign-in (each routes.tsx marks them "public"); every other lazy page outside
 *  src/modules/portal/ is a staff page. A file here must be a lazy page in the source (check 1). */
// Not here: /sign-in/callback (platform/callback-page.tsx) opens without a session but is the staff sign-in's own door, drawn
// with the staff frame's SignInCard (platform/frame.tsx), so it is a staff page.
export const PUBLIC_PAGES = [
  "src/modules/front-door/coverage-page.tsx",
  "src/modules/front-office/sales/web-form-page.tsx",
  "src/modules/front-office/booking-public/site.tsx",
  "src/modules/front-office/booking-public/manage-page.tsx",
  "src/modules/front-office/booking-public/type-page.tsx",
  "src/modules/front-office/public-sign/sign-page.tsx",
  "src/modules/platform/staff/accept-page.tsx",
  "src/modules/platform/signup/pricing-page.tsx",
  "src/modules/platform/signup/signup-page.tsx",
  "src/modules/platform/signup/verify-page.tsx",
  "src/modules/platform/signup/invited-page.tsx",
  "src/modules/platform/trust/public-trust-page.tsx",
  "src/modules/platform/trust/security-overview-page.tsx",
  "src/modules/platform/status/public-status-page.tsx",
  "src/modules/platform/accessibility/statement-page.tsx",
  "src/modules/platform/legal/legal-page.tsx",
  "src/modules/platform/help/help-page.tsx",
  "src/modules/client-money/pay/pay-page.tsx",
  "src/runtime/link-page.tsx",
];
/** What the first load may carry from src/pages, src/runtime and src/modules besides every routes.tsx: the front door ("/")
 *  and the small contract, session and words files the routes and the frames read. A new file here is a reviewed choice. */
export const ENTRY_ALLOW = [
  "src/modules/front-door/root-route.tsx", "src/modules/front-door/front-door-page.tsx", "src/modules/front-door/root.ts",
  "src/modules/front-door/target.ts", "src/modules/front-door/claims.ts",
  "src/modules/platform/session.ts", "src/modules/system/session.ts", "src/modules/system/contract.ts",
  "src/modules/front-office/sales/contract.ts", "src/modules/portal/copy.ts", "src/pages/workspace/setup-rail.tsx",
];
export function entryProblems(entryModules: string[]): string[] {
  return entryModules.filter((f) => /^src\/(pages|runtime|modules)\//.test(f) && !f.endsWith("/routes.tsx") && !ENTRY_ALLOW.includes(f))
    .map((f) => `the first load (index.html) holds ${f}: load it with lazyPage, or name it in ENTRY_ALLOW`);
}
const PORTAL_PREFIX = "src/modules/portal/";
const PORTAL_HOME = "src/modules/portal/home-page.tsx";

export function planeOf(src: string): Plane {
  return src.startsWith(PORTAL_PREFIX) ? "portal" : PUBLIC_PAGES.includes(src) ? "public" : "staff";
}

/** Every page source the app loads with lazyPage(() => import("…")), as "src/…" paths, read from the given files. */
export function lazyPages(files: string[]): string[] {
  const out = new Set<string>();
  for (const f of files) {
    for (const [, spec] of [...readFileSync(f, "utf8").matchAll(/lazyPage\(\s*(?:async\s*)?\(\)\s*=>[\s\S]*?(?=\n(?:const|export|\}\);))/g)].flatMap((m: RegExpExecArray) => [...m[0].matchAll(/import\(\s*["'`]([^"'`]+)["'`]\s*\)/g)])) {
      const abs = spec.startsWith("@/") ? join(WEB, "src", spec.slice(2)) : resolve(dirname(f), spec);
      out.add(relative(WEB, abs.endsWith(".tsx") ? abs : `${abs}.tsx`));
    }
  }
  return [...out];
}

/** Chunk files reachable from `file` by static imports (what the browser loads with it), `file` included. */
export function staticClosure(m: Manifest, file: string): Set<string> {
  const byFile = new Map(Object.values(m).map((c) => [c.file, c]));
  const seen = new Set<string>(), todo = [file];
  while (todo.length) { const f = todo.pop()!; if (seen.has(f)) continue; seen.add(f); for (const k of byFile.get(f)?.imports ?? []) if (m[k]) todo.push(m[k].file); }
  return seen;
}

/** Every refusal for this build, each naming the files; empty when the planes are apart. */
export function chunkProblems(m: Manifest, chunks: Built[], pages: string[]): string[] {
  const out: string[] = [];
  const entry = Object.values(m).find((c) => c.isEntry);
  if (!entry) return ["no entry (index.html) in the manifest"];
  const home = new Map<string, string>();   // page source → the chunk file it is in
  for (const c of chunks) for (const mod of c.modules) if (pages.includes(mod)) home.set(mod, c.file);
  for (const p of pages) if (!home.has(p)) out.push(`the lazy page ${p} is in no chunk of the build`);
  const staff = pages.filter((p) => planeOf(p) === "staff"), others = pages.filter((p) => planeOf(p) !== "staff");
  if (staff.length < 20) out.push(`only ${staff.length} staff pages load lazily`);
  if (!others.some((p) => planeOf(p) === "portal")) out.push("no portal page loads lazily");
  const staffIn = (file: string) => staff.filter((p) => home.get(p) === file);
  const starts: [string, string][] = [["the first load (index.html)", entry.file], ...others.filter((p) => home.has(p)).map((p): [string, string] => [`${planeOf(p)} page ${p}`, home.get(p)!])];
  for (const [what, file] of starts) for (const f of staticClosure(m, file)) for (const s of staffIn(f)) out.push(`${what} loads the staff page ${s} (${f})`);
  return [...new Set(out)];
}

const fail: string[] = [];
const check = (ok: boolean, what: string) => { console.log(`${ok ? "PASS" : "FAIL"} ${what}`); if (!ok) fail.push(what); };

// 3 first: the rule must fail on a mutated build (a portal page that imports a staff page eagerly), else a pass means nothing.
{
  const staffPages = Array.from({ length: 20 }, (_, i) => `src/modules/platform/p${i}.tsx`);
  const pages = [...staffPages, "src/modules/portal/home-page.tsx", "src/modules/front-office/sales/leads-page.tsx"];
  const m: Manifest = {
    "index.html": { file: "assets/index.js", isEntry: true },
    "src/modules/portal/home-page.tsx": { file: "assets/home-page.js", isDynamicEntry: true, imports: ["index.html", "_shared.js"] },
    "_shared.js": { file: "assets/shared.js" },
    "_leads-page.js": { file: "assets/leads-page.js", imports: ["index.html", "_shared.js"] },   // as Vite 8 writes an eager-and-lazy page
  };
  const chunks: Built[] = [{ file: "assets/index.js", modules: ["src/main.tsx"] }, { file: "assets/home-page.js", modules: ["src/modules/portal/home-page.tsx"] },
    { file: "assets/shared.js", modules: ["src/components/ui/controls.tsx"] }, { file: "assets/leads-page.js", modules: ["src/modules/front-office/sales/leads-page.tsx"] },
    ...staffPages.map((p, i) => ({ file: `assets/p${i}.js`, modules: [p] }))];
  check(chunkProblems(m, chunks, pages).length === 0, "self-test: the unmutated synthetic build passes");
  m["src/modules/portal/home-page.tsx"].imports!.push("_leads-page.js");
  const p = chunkProblems(m, chunks, pages);
  check(p.some((s) => s.includes("portal page src/modules/portal/home-page.tsx loads the staff page src/modules/front-office/sales/leads-page.tsx")), `self-test: a portal page importing a staff page fails (${p.join("; ") || "no problem found"})`);
  m["src/modules/portal/home-page.tsx"].imports!.pop();
  chunks[1].modules.push("src/modules/platform/p0.tsx"); chunks.find((c) => c.file === "assets/p0.js")!.modules = [];   // merged into the portal's chunk
  check(chunkProblems(m, chunks, pages).some((s) => s.includes("loads the staff page src/modules/platform/p0.tsx (assets/home-page.js)")), "self-test: a staff page inside a portal chunk fails");
  check(entryProblems(["src/main.tsx", "src/modules/platform/routes.tsx", "src/modules/portal/copy.ts"]).length === 0, "self-test: an entry of routes and allowed files passes");
  check(entryProblems(["src/modules/platform/routes.tsx", "src/pages/structure.tsx"]).some((s) => s.includes("src/pages/structure.tsx")), "self-test: a page imported eagerly into the entry fails (review r1 I1: App.tsx importing StructurePage)");
}

const dist = mkdtempSync(join(tmpdir(), "adopt04-"));
try {
  type Out = { output: { type: string; fileName: string; moduleIds?: string[] }[] };
  let chunks: Built[] = [];
  try {
    const r = await build({ configFile: join(WEB, "vite.config.ts"), root: WEB, logLevel: "warn", build: { outDir: dist, emptyOutDir: true, manifest: true } }) as Out | Out[];
    chunks = (Array.isArray(r) ? r : [r]).flatMap((o) => o.output).filter((c) => c.type === "chunk")
      .map((c) => ({ file: c.fileName, modules: (c.moduleIds ?? []).filter((id) => id.startsWith(WEB)).map((id) => relative(WEB, id.split("?")[0])) }));
    check(chunks.length > 1, `vite build exits 0 with ${chunks.length} chunks`);
  } catch (e) { check(false, `vite build: ${String(e).slice(0, 800)}`); }
  const m = JSON.parse(readFileSync(join(dist, ".vite", "manifest.json"), "utf8")) as Manifest;
  const routeFiles = [join(WEB, "src", "App.tsx"), ...readdirSync(join(WEB, "src", "modules"), { recursive: true, encoding: "utf8" })
    .filter((f) => f.endsWith("routes.tsx") && !f.split("/")[0].startsWith("_")).map((f) => join(WEB, "src", "modules", f))];
  const pages = lazyPages(routeFiles);
  const count = (p: Plane) => pages.filter((s) => planeOf(s) === p).length;
  console.log(`lazy pages: ${count("staff")} staff, ${count("portal")} portal, ${count("public")} public (from ${routeFiles.length} files)`);
  const missing = PUBLIC_PAGES.filter((p) => !pages.includes(p));
  check(missing.length === 0, `1 every named public page loads lazily${missing.length ? ` (missing: ${missing.join(", ")})` : ""}`);
  check(pages.includes(PORTAL_HOME), `1 the portal's home page loads lazily (${PORTAL_HOME})`);
  const entryMods = chunks.find((c) => c.file === Object.values(m).find((x) => x.isEntry)?.file)?.modules ?? [];
  const ep = entryProblems(entryMods);
  for (const p of ep) console.log(`  ${p}`);
  check(entryMods.length > 0 && ep.length === 0, "3 the first load holds no page beyond routes.tsx and ENTRY_ALLOW");
  const problems = chunkProblems(m, chunks, pages);
  for (const p of problems) console.log(`  ${p}`);
  check(problems.length === 0, "2 no staff page is in, or loads with, the first load or a portal or public page's chunk");
  // Sizes: the portal's first load (entry + the home page's static chunks) against the whole app's JavaScript.
  const bytes = (f: string) => { const b = readFileSync(join(dist, f)); return { raw: b.length, gz: gzipSync(b, { level: 9 }).length }; };
  const sum = (files: string[]) => files.map(bytes).reduce((a, b) => ({ raw: a.raw + b.raw, gz: a.gz + b.gz }), { raw: 0, gz: 0 });
  const entry = Object.values(m).find((c) => c.isEntry)!, homeFile = chunks.find((c) => c.modules.includes(PORTAL_HOME))?.file;
  const first = new Set([...staticClosure(m, entry.file), ...(homeFile ? staticClosure(m, homeFile) : [])].filter((f) => f.endsWith(".js")));
  const all = chunks.map((c) => c.file).filter((f) => !/^assets\/pdf/.test(f));
  const portal = sum([...first]), whole = sum(all), kb = (n: number) => `${(n / 1000).toFixed(1)} kB`;
  console.log(`portal first load: ${kb(portal.raw)} (gzip ${kb(portal.gz)}) in ${first.size} files; the whole app's JavaScript (PDF.js apart): ${kb(whole.raw)} (gzip ${kb(whole.gz)}) in ${all.length} files`);
  check(portal.raw < whole.raw / 2, "the portal's first load is under half the whole app's JavaScript");
} finally {
  rmSync(dist, { recursive: true, force: true });
}
console.log(fail.length ? `\nFAIL: ${fail.length} check(s)` : "\nPASS: ADOPT-04 chunk check");
process.exit(fail.length ? 1 : 0);
