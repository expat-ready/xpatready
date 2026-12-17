// PL-22b (P-993 (3), P-994; EXPERIENCE §1): the shared components in web/src/components/ui take every colour and corner
// radius from the token file, so every screen gets them one way. Proves: 0 raw hex colours and 0 off-token radii in
// web/src/components/ui (code only, comments aside); a radius is on the tokens when Tailwind 4's value for it (read from
// node_modules/tailwindcss/theme.css, not remembered) is one of the token file's scale.radius values (4/8/12 px), or it
// is none/full, or it reads an --er-radius-* token; the AI colour the components drew as raw violet hex is a colour role
// in the token file (--color-ai, --color-text-ai) at the same values; hex-baseline.json was lowered by the hex removed.
// Each rule has a failing case (a planted #123456 and a planted rounded-md fail it). A class name built at run time
// (`rounded-${s}`) is not resolved: a code check cannot know its value (review r1 Nit 1). Colours that are not hex
// (Tailwind's own palette, rgb()) are PL-22c's guard. No server, no model call (US$0).
//   tsx studio/tests/check_pl22b_components.ts
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { countHex } from "../tools/count-hex.mjs";
import { tokens, RADII, TW, offTokenRadii, rawHex } from "./lib/token-scan.ts";

const STUDIO = join(import.meta.dirname, "..");
const UI = join(STUDIO, "web", "src", "components", "ui");
let pass = 0, fail = 0;
const ok = (name: string, cond: boolean, detail?: unknown) => { if (cond) pass++; else fail++; console.log(`${cond ? "PASS" : "FAIL"}  ${name}${detail !== undefined ? ` — ${typeof detail === "string" ? detail : JSON.stringify(detail)}` : ""}`); };

ok("PL-22b setup: the token file's radii are 4, 8 and 12 px", RADII.join(",") === "4,8,12", RADII);
ok("PL-22b setup: Tailwind's radius scale is read from its theme.css (rounded-md is 6 px, rounded-lg 8, rounded-xl 12)", TW.get("md") === 6 && TW.get("lg") === 8 && TW.get("xl") === 12 && TW.get("") === 4, Object.fromEntries(TW));

// 1. The shared components: 0 raw hex, 0 off-token radius.
// Every file under components/ui, subfolders too, in any form a component or its style can take (breaker r1 m5).
const files = (readdirSync(UI, { recursive: true }) as string[]).filter((f) => /\.(?:[jt]sx?|m?js|css)$/.test(f) && !f.endsWith(".d.ts")).map((f) => join(UI, f));
ok("PL-22b 1 setup: the shared components are read (at least the 15 files in web/src/components/ui today)", files.length >= 15, files.length);
const hex = files.map((f) => [relative(STUDIO, f), Math.max(countHex(f, readFileSync(f, "utf8")), rawHex(f, readFileSync(f, "utf8")))] as const).filter(([, n]) => n > 0);
ok("PL-22b 1: no raw hex colour in web/src/components/ui (colours come from the token file's roles)", hex.length === 0, hex);
const radii = files.flatMap((f) => offTokenRadii(f, readFileSync(f, "utf8")).map((r) => `${relative(STUDIO, f)}: ${r}`));
ok("PL-22b 1: no off-token corner radius in web/src/components/ui (every radius is 4, 8 or 12 px, none or full)", radii.length === 0, radii);

// 2. Fail cases: what main 9675287ce had, and the mutations the row names.
const MAIN = `const TONE = { ai: "bg-[#7c3aed]/12 text-[#6d28d9] dark:text-[#c4b5fd]" }; const bar = { ai: "border-l-[#7c3aed]" };
export const Pill = () => <span className="inline-flex rounded-md border px-1.5">x</span>;`;
ok("PL-22b 2 fail case: main's controls.tsx shape (4 raw hex and rounded-md) is found by both rules", countHex("controls.tsx", MAIN) === 4 && JSON.stringify(offTokenRadii("controls.tsx", MAIN)) === JSON.stringify(["rounded-md"]), { hex: countHex("controls.tsx", MAIN), radii: offTokenRadii("controls.tsx", MAIN) });
ok("PL-22b 2 mutation: a planted #123456 fails the hex rule", countHex("x.tsx", `const a = <p className="text-[#123456]">x</p>;`) === 1 && rawHex("x.tsx", `const a = <p className="text-[#123456]">x</p>;`) === 1);
ok("PL-22b 2 mutation: a planted rounded-md fails the radius rule", offTokenRadii("x.tsx", `const a = <p className="rounded-md">x</p>;`).length === 1);
const OFF = ["rounded-md", "rounded-xs", "rounded-2xl", "rounded-3xl", "rounded-[1.75rem]", "rounded-[8px]", "rounded-t-md", "sm:rounded-md", "rounded-md!", "!rounded-md", "rounded-tl-2xl", "rounded-(--radius-x)", "[&>p]:rounded-md"];
const offMissed = OFF.filter((c) => offTokenRadii("x.tsx", `const a = "${c}";`).length !== 1);
ok("PL-22b 2 fail case: 6 px, 2 px, 16 px, 24 px, a one-off rem or px, a side, a variant, ! either side, a corner and a foreign var are each found", offMissed.length === 0, offMissed);
const CODE = { "style borderRadius: 6": `const s = { borderRadius: 6 };`, 'style borderRadius: "6px"': `const s = { borderRadius: "6px" };`, "css border-radius: 6px": "const c = `a{border-radius:6px}`;" };
const codeMissed = Object.entries(CODE).filter(([, s]) => offTokenRadii("x.tsx", s).length !== 1).map(([k]) => k);
ok("PL-22b 2 fail case: a radius in an inline style or a CSS string is found", codeMissed.length === 0, codeMissed);
// Breaker round 1 (B1, B3-B5 Major; m1, m4, m5 Minor): each form below put a raw colour or an off-token radius past the check.
const BREAKER: Record<string, [string, string, "hex" | "radius"]> = {
  "B1 shadow-[0_0_0_1px_#7c3aed]": ["x.tsx", `const a = "shadow-[0_0_0_1px_#7c3aed]";`, "hex"],
  "B1 border-[#7c3aed_solid]": ["x.tsx", `const a = "border-[#7c3aed_solid]";`, "hex"],
  "B3 { borderTopLeftRadius: 6 }": ["x.tsx", `const s = { borderTopLeftRadius: 6 };`, "radius"],
  'B4 { borderStartStartRadius: "6px" }': ["x.tsx", `const s = { borderStartStartRadius: "6px" };`, "radius"],
  "B5 [border-top-left-radius:6px]": ["x.tsx", `const a = "[border-top-left-radius:6px]";`, "radius"],
  "css border-bottom-right-radius: 6px": ["x.tsx", "const c = `a{border-bottom-right-radius: 6px}`;", "radius"],
  "m1 [--radius-lg:6px] rounded-lg": ["x.tsx", `const a = "[--radius-lg:6px] rounded-lg";`, "radius"],
  'm1 { "--radius-lg": "6px" }': ["x.tsx", `const s = { "--radius-lg": "6px" };`, "radius"],
  "m4 calc() around a token": ["x.tsx", "const c = `a{border-radius:calc(var(--er-radius-md) - 2px)}`;", "radius"],
  'm4 ["borderRadius"]: 6': ["x.tsx", `const s = { ["borderRadius"]: 6 };`, "radius"],
  "m4 { borderRadius } shorthand": ["x.tsx", `const s = { borderRadius };`, "radius"],
  "m5 a .css file": ["x.css", `/* rounded-md */ .a { border-radius: 6px; color: #7c3aed; }`, "radius"],
  "rounded-[--er-radius-md] (not a variable to Tailwind 4)": ["x.tsx", `const a = "rounded-[--er-radius-md]";`, "radius"],
};
const brkMissed = Object.entries(BREAKER).filter(([, [f, s, kind]]) => (kind === "hex" ? rawHex(f, s) : offTokenRadii(f, s).length) !== 1).map(([k]) => k);
ok("PL-22b 2 fail case: the breaker's round 1 forms (hex joined by _, one-corner radii in code, CSS and arbitrary properties, a redefined --radius-*, calc() round a token, computed and shorthand keys, a .css file) are each found once", brkMissed.length === 0, brkMissed);
ok("PL-22b 2 fail case: a .css file's hex is found too", rawHex("x.css", `/* #ffffff */ .a { color: #7c3aed; }`) === 1);
const brkFine = [offTokenRadii("x.tsx", `const s = { borderTopLeftRadius: "var(--er-radius-sm)", ["borderRadius"]: "var(--er-radius-lg)" }; const c = "[border-top-left-radius:var(--er-radius-md)]";`), offTokenRadii("x.css", `.a { border-radius: var(--er-radius-md); }`)].flat();
ok("PL-22b 2: a one-corner or whole radius that reads an --er-radius token, in code, an arbitrary property or CSS, is not counted", brkFine.length === 0, brkFine);
const ON = ["rounded", "rounded-sm", "rounded-lg", "rounded-xl", "rounded-full", "rounded-none", "rounded-t-lg", "sm:rounded-xl", "rounded-[var(--er-radius-md)]", "rounded-(--er-radius-lg)", "rounded-b-none"];
const onFlagged = ON.filter((c) => offTokenRadii("x.tsx", `const a = "${c}";`).length);
ok("PL-22b 2: the classes on the tokens (4, 8, 12 px, none, full, an --er-radius token) and their sides and variants are not counted", onFlagged.length === 0, onFlagged);
ok("PL-22b 2: a radius named in a comment, and borderRadius from a token, are not counted", offTokenRadii("x.tsx", `// rounded-md was 6 px\nconst s = { borderRadius: "var(--er-radius-md)" };`).length === 0);

// 3. The AI colour is a role in the token file at the values the components drew; the hex baseline went down by 4.
const color = tokens.color, ai = tokens.erv2.ai;
ok("PL-22b 3: --color-ai is the AI fill (#7c3aed) in both sheets", color.ai.$value === "{erv2.ai.600}" && color.ai.$extensions["com.expatready.modes"].dark === "{erv2.ai.600}" && ai["600"].$value.hex === "#7c3aed");
ok("PL-22b 3: --color-text-ai is #6d28d9 in light and #c4b5fd in dark (the values the Pill drew)", color["text-ai"].$value === "{erv2.ai.700}" && color["text-ai"].$extensions["com.expatready.modes"].dark === "{erv2.ai.300}" && ai["700"].$value.hex === "#6d28d9" && ai["300"].$value.hex === "#c4b5fd");
const css = readFileSync(join(STUDIO, "web", "src", "styles", "tokens.css"), "utf8");
ok("PL-22b 3: tokens.css declares --color-ai and --color-text-ai in @theme, so bg-ai and text-text-ai exist", /--color-ai: var\(--erv2-ai-600\);/.test(css) && /--color-text-ai: var\(--erv2-ai-700\);/.test(css) && /--color-text-ai: var\(--erv2-ai-300\);/.test(css));
const controls = readFileSync(join(UI, "controls.tsx"), "utf8");
ok("PL-22b 3: the Pill's and the Notice's ai tone read the role (bg-ai/12 text-text-ai, border-l-ai)", controls.includes(`ai: "border-transparent bg-ai/12 text-text-ai"`) && controls.includes(`ai: "border-l-ai"`));
const baseline = JSON.parse(readFileSync(join(STUDIO, "tools", "hex-baseline.json"), "utf8")).total;
ok("PL-22b 3: hex-baseline.json is lowered by the 4 hex removed (76 → 72) and only lowered since (PL-22c), never raised", baseline <= 72, baseline);

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
