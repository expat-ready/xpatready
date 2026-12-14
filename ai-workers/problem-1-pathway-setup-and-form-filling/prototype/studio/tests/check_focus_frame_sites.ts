// FOCUS-FRAME (CR-183, P-502): a raw `requestAnimationFrame(() => …focus())` bets that the next frame comes after the
// render and before the person's next key (PF120-K-FLAKE, #5586). New code moves focus through `focusSoon`
// (web/src/lib/focus-soon.ts); the sites left move area by area in later rows. This check prints the number of raw
// sites (a requestAnimationFrame call whose callback calls .focus(), on one line or across lines) under web/src and fails
// if it rises above CEILING. A row that moves sites lowers CEILING in the same PR. Pure: reads files, no server; US$0.
//   tsx studio/tests/check_focus_frame_sites.ts
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { recorder } from "./runtime/api.ts";

const CEILING = 127;   // FOCUS-FRAME part 1, after insert() moved to focusSoon (this counter on origin/main ceed1f1e7: 128)
const WEB = join(import.meta.dirname, "..", "web", "src");
const { ok, summary } = recorder();

/** The callbacks of every requestAnimationFrame( … ) call in `src` that call .focus( (balanced parentheses, strings skipped). */
export function rawFocusFrames(src: string): string[] {
  const out: string[] = [];
  const re = /requestAnimationFrame\s*\(/g;
  for (let m = re.exec(src); m; m = re.exec(src)) {
    let depth = 1, i = m.index + m[0].length, quote = "";
    for (; i < src.length && depth > 0; i++) {
      const c = src[i];
      if (quote) { if (c === "\\") i++; else if (c === quote) quote = ""; continue; }
      if (c === '"' || c === "'" || c === "`") quote = c;
      else if (c === "(") depth++;
      else if (c === ")") depth--;
    }
    const arg = src.slice(m.index + m[0].length, i - 1);
    if (/\.focus\s*\(/.test(arg)) out.push(arg);
  }
  return out;
}

const files = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((d) =>
  d.isDirectory() ? files(join(dir, d.name)) : /\.(ts|tsx)$/.test(d.name) ? [join(dir, d.name)] : []);
const perFile = files(WEB).map((f) => ({ f: relative(WEB, f), n: rawFocusFrames(readFileSync(f, "utf8")).length })).filter((x) => x.n > 0);
const total = perFile.reduce((s, x) => s + x.n, 0);
console.log(`raw requestAnimationFrame(() => …focus()) sites under web/src: ${total} in ${perFile.length} files (ceiling ${CEILING})`);

// The counter itself, a pass and a fail each.
ok("FOCUS-FRAME counter: a one-line and a multi-line frame that focus count; a frame that only measures, and focusSoon, do not",
  rawFocusFrames(`requestAnimationFrame(() => el.focus());\nrequestAnimationFrame(() => {\n  if (x) { b.current?.focus({ preventScroll: true }); }\n});\nrequestAnimationFrame(() => setW(el.offsetWidth));\nfocusSoon(() => el);`).length === 2);
ok("FOCUS-FRAME counter fail: a planted raw site on top of the web app's files is counted (the check would fail)",
  rawFocusFrames(`requestAnimationFrame(() => { if (el) { el.focus(); el.setSelectionRange(1, 1); } });`).length === 1);
ok("FOCUS-FRAME: insert() on the template page and bulk-lines' focus use focusSoon, no raw frame",
  !perFile.some((x) => x.f === "modules/system/template-page.tsx" && x.n > 0) && !perFile.some((x) => x.f === "components/bulk-lines.tsx")
  && /focusOnceDrawn\(\(\) => bodyRef\.current/.test(readFileSync(join(WEB, "modules/system/template-page.tsx"), "utf8")), perFile.filter((x) => /template-page|bulk-lines/.test(x.f)));
ok(`FOCUS-FRAME: raw next-frame focus sites do not rise (${total} ≤ ${CEILING})`, total <= CEILING, { total, CEILING });
process.exit(summary() ? 1 : 0);
