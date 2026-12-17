// UI-BAR-ENFORCE item 1 (R1.80; founder via desk 3, 17 Dec 08:56 IST: "word by word audit, best in class copywriting
// … nobody can surpass these"; P-611a: each UI rule has a check that fails on a planted case). The copy lint reads the
// words a person sees in web/src: JSX text, and string and template literals in code (through the TypeScript parser, as
// type-scale.mjs does, so comments never count), less the literals that are code, not words: imports, types, keys,
// comparisons (`status === "Sample"`), case labels, element-access keys, class and route attributes (className, to,
// href, data-*, …: CODE_ATTR; every other prop is words) and the arguments of code calls (cn, fetch, querySelector,
// setItem, console.*, …). Four rules:
//   sample    "Sample" shown with no recording-mode switch: the word may be shown only from a component that reads
//             recording mode (an identifier useRecording, isRecording or recording in an enclosing function), so a film can
//             hide it (AGENTS rule 4; founder, 16 Dec). Lower-case "sample" in a sentence is not the label.
//   example   an example.com / .org / .net address or link: a person reads a placeholder that is not theirs.
//   code      one of our internal codes on screen: QA-n, PF-n, P-n (a decision), R1.n (lib/without-codes.ts strips them
//             from sentences built for the record; a literal must not carry one).
//   deny      a deny-list of untrue advice, each with where it is untrue and why (DENY below).
// Zero baseline but an explicit, dated allow-list (ALLOW below): exact counts per file and rule, so a new finding fails
// and a fix must lower its line (the list can only shrink). Tests and
// *.test.* files are not read. No server, no model call (US$0).
//   node studio/tools/copy-lint.mjs             check (exit 1 on a finding off the allow-list, or a stale allow entry)
//   node studio/tools/copy-lint.mjs --all       every finding with file:line, allow-listed ones too (the UI lanes' list)
//   node studio/tools/copy-lint.mjs --counts    the findings as allow-list lines (file|rule: count)
// COPY_ROOT (env) points the lint at another studio-shaped folder (its web/src): the test plants a fail there;
// COPY_ALLOW_ONLY narrows the allow-list to one file for it.
// Test: studio/tests/check_copy_lint.ts.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "../node_modules/typescript/lib/typescript.js";

const STUDIO = process.env.COPY_ROOT || join(import.meta.dirname, "..");
// COPY_ALLOW_ONLY (env, tests only): keep only that file's allow-list lines, so a planted copy holding one file is
// judged on that file alone ("-" keeps none).
const ONLY = process.env.COPY_ALLOW_ONLY;
const AREA = "web/src";
export const SCRIPT = fileURLToPath(import.meta.url);

export const RULES = {
  sample: { re: /\bSample\b/, why: "\"Sample\" shown with no recording-mode switch (read useRecording so a film can hide it)" },
  example: { re: /\bexample\.(?:com|org|net)\b/i, why: "an example.com address or link on screen" },
  code: { re: /(?<![\w.-])(?:QA-\d+|PF-\d+[a-z0-9-]*|P-\d+[a-z]?|R1\.\d+)(?![\w])/, why: "an internal code on screen (QA-, PF-, P-n, R1.n)" },
};
/** Untrue advice: the words, the files where they are untrue, and why. Add a line, with its date and source. */
export const DENY = [
  { re: /\bsign in again\b/i, where: /(?:^|\/)(?:saas|billing)(?:\/|[-.])|billing/i, why: "a billing problem is never fixed by signing in again (founder, 17 Dec)" },
];
/** JSX attributes whose value is code (a class, a route, an id, a variant): every other attribute is read as words
 *  (review r1 I3: a short list of word props missed body=, value=, content= and ~55 sentence props on main). */
const CODE_ATTR = /^(?:className|class|style|to|href|src|srcSet|key|id|ref|role|type|name|htmlFor|form|method|action|encType|as|variant|tone|size|rel|target|lang|dir|autoComplete|autoCapitalize|inputMode|pattern|accept|align|side|sideOffset|icon|mode|kind|state|area|path|route|step|min|max|tabIndex|slot|testId|testid|data-[\w-]*|aria-(?:controls|labelledby|describedby|owns|activedescendant|current|live|haspopup|expanded|selected|checked|pressed|hidden|invalid|required|sort|orientation|level|posinset|setsize|valuenow|valuemin|valuemax)|on[A-Z]\w*)$/;
/** Object keys whose values are ids the code reads (a claim's rows, a record's id), never words. */
const ID_KEY = /^["']?(?:\w*(?:Rows|Ids|Keys|Codes|Refs)|id|ids|row|rows|key|keys|code|codes|ref|refs|kind|item|items|decision|decisions)["']?$/;
/** Calls whose string arguments are code, not words. */
const CONSOLE_CALL = /^(?:log|debug|warn|error|info|assert|trace|table)$/;   // code only on console (toast.error(...) is words, review r1 I3)
const CODE_CALL = /^(?:cn|clsx|cva|fetch|api\w*|get|post|put|patch|del|navigate|querySelector(?:All)?|closest|matches|getAttribute|setAttribute|removeAttribute|hasAttribute|getItem|setItem|removeItem|setProperty|getPropertyValue|addEventListener|removeEventListener|dispatchEvent|matchMedia|RegExp|URL|URLSearchParams|require|import|test|match|matchAll|replace|replaceAll|split|startsWith|endsWith|includes|indexOf|has|delete|Symbol|createElement|getElementById|useParams|useSearchParams|useQuery|useMutation|invalidateQueries|setQueryData|getQueryData|track|log|debug|warn|error|info|assert)$/;

/**
 * ALLOW: the findings on origin/main 79ec80a4a0 when the lint began (17 Dec 2026), as "file|rule": count, for the UI
 * lanes to fix (screens rows; the list by file:line is product/qa/reviews/claude-elegant-feynman-jezt68.copy-lint-findings.md,
 * and `--all` prints it again). A count is exact: a new finding in a listed file fails (the count rises), and a fix
 * must lower or delete its line in the same PR (the count falls), so the list only shrinks. Never add a line.
 */
export const ALLOW_DATE = "2026-12-17";
export const ALLOW = {
  "web/src/App.tsx|code": 1,
  "web/src/App.tsx|sample": 10,
  "web/src/components/add-to-structure.tsx|sample": 2,
  "web/src/components/ai-launch.tsx|sample": 1,
  "web/src/components/answer-key-editors.tsx|code": 1,
  "web/src/components/answer-key-editors.tsx|sample": 9,
  "web/src/components/answer-key-gate.tsx|sample": 2,
  "web/src/components/answer-keys.tsx|code": 1,
  "web/src/components/answer-keys.tsx|sample": 2,
  "web/src/components/channels.tsx|sample": 3,
  "web/src/components/demo-finished-story.tsx|sample": 4,
  "web/src/components/draft-fields.tsx|sample": 1,
  "web/src/components/eligibility-gates-editor.tsx|sample": 5,
  "web/src/components/form-choices.tsx|sample": 2,
  "web/src/components/form-field-conditions.tsx|sample": 1,
  "web/src/components/pqr-draft.tsx|sample": 1,
  "web/src/components/public-footer.tsx|sample": 1,
  "web/src/components/qd-draft.tsx|sample": 1,
  "web/src/components/rule-facts.tsx|sample": 2,
  "web/src/components/setup-strip.tsx|sample": 2,
  "web/src/components/source-panel.tsx|sample": 4,
  "web/src/components/unsourced-numbers.tsx|sample": 2,
  "web/src/modules.tsx|code": 1,
  "web/src/modules/_example/routes.tsx|code": 1,
  "web/src/modules/client-money/exports/page.tsx|sample": 1,
  "web/src/modules/client-money/statements/send-statement.tsx|sample": 1,
  "web/src/modules/front-door/coverage-page.tsx|sample": 4,
  "web/src/modules/front-office/assessment/assessment-panel.tsx|sample": 5,
  "web/src/modules/front-office/assessment/run-sheet.tsx|sample": 1,
  "web/src/modules/front-office/booking-public/type-page.tsx|example": 1,
  "web/src/modules/front-office/embed/form-embed.js|example": 1,
  "web/src/modules/front-office/retainers/templates-page.tsx|sample": 2,
  "web/src/modules/front-office/sales/person-email.tsx|example": 1,
  "web/src/modules/front-office/sales/web-form-page.tsx|example": 1,
  "web/src/modules/front-office/sales/web-form-settings-page.tsx|example": 2,
  "web/src/modules/front-office/sign/contract.ts|sample": 1,
  "web/src/modules/platform/accessibility/statement-page.tsx|sample": 1,
  "web/src/modules/platform/accessibility/statement.ts|sample": 1,
  "web/src/modules/platform/account/licence-form.tsx|sample": 2,
  "web/src/modules/platform/audit/contract.ts|sample": 1,
  "web/src/modules/platform/complaints/action-drawer.tsx|sample": 1,
  "web/src/modules/platform/complaints/contract.ts|sample": 1,
  "web/src/modules/platform/complaints/list-page.tsx|sample": 1,
  "web/src/modules/platform/complaints/record-drawer.tsx|sample": 2,
  "web/src/modules/platform/complaints/record-page.tsx|sample": 3,
  "web/src/modules/platform/custom-fields/contract.ts|example": 1,
  "web/src/modules/platform/custom-fields/field-input.tsx|example": 1,
  "web/src/modules/platform/frame.tsx|sample": 2,
  "web/src/modules/platform/help/help-entries.ts|sample": 1,
  "web/src/modules/platform/home/release-one-menu.ts|sample": 1,
  "web/src/modules/platform/legal/legal-page.tsx|sample": 1,
  "web/src/modules/platform/messages/templates/contract.ts|sample": 2,
  "web/src/modules/platform/messages/templates/templates-page.tsx|sample": 2,
  "web/src/modules/platform/saas/billing-contract.ts|sample": 1,
  "web/src/modules/platform/settings/help-button.tsx|sample": 1,
  "web/src/modules/platform/signup/invited-page.tsx|sample": 1,
  "web/src/modules/platform/signup/pricing-page.tsx|sample": 1,
  "web/src/modules/platform/signup/signup-page.tsx|example": 1,
  "web/src/modules/platform/signup/signup-page.tsx|sample": 1,
  "web/src/modules/platform/trust/claims.ts|code": 5,
  "web/src/modules/platform/trust/contract.ts|sample": 1,
  "web/src/modules/platform/trust/proof-numbers.tsx|sample": 2,
  "web/src/modules/system/contract.ts|sample": 1,
  "web/src/modules/system/privacy/contract.ts|sample": 1,
  "web/src/modules/system/templates-contract.ts|sample": 3,
  "web/src/pages/client-words-panel.tsx|sample": 1,
  "web/src/pages/combination.tsx|sample": 2,
  "web/src/pages/field-scope.tsx|sample": 1,
  "web/src/pages/history.tsx|sample": 2,
  "web/src/pages/library-forms.tsx|code": 2,
  "web/src/pages/library-forms.tsx|sample": 11,
  "web/src/pages/library-rules.tsx|sample": 1,
  "web/src/pages/library.tsx|sample": 2,
  "web/src/pages/must-verify-panel.tsx|sample": 1,
  "web/src/pages/programs.tsx|sample": 2,
  "web/src/pages/proposals.tsx|sample": 1,
  "web/src/pages/providers-panel.tsx|sample": 1,
  "web/src/pages/release.tsx|sample": 1,
  "web/src/pages/review-items.tsx|sample": 12,
  "web/src/pages/review.tsx|sample": 3,
  "web/src/pages/sets-panel.tsx|sample": 1,
  "web/src/pages/start.tsx|sample": 1,
  "web/src/pages/structure.tsx|sample": 2,
  "web/src/pages/supplies-panel.tsx|sample": 1,
  "web/src/pages/workspace/documents.tsx|sample": 3,
  "web/src/pages/workspace/finder.tsx|sample": 2,
  "web/src/pages/workspace/forms.tsx|sample": 10,
  "web/src/pages/workspace/preview.tsx|sample": 5,
  "web/src/pages/workspace/questionnaires.tsx|code": 1,
  "web/src/pages/workspace/questionnaires.tsx|sample": 7,
  "web/src/runtime/case-decision.tsx|sample": 2,
  "web/src/runtime/case-overview.tsx|sample": 1,
  "web/src/runtime/cases.tsx|sample": 3,
  "web/src/runtime/clients.tsx|sample": 2,
  "web/src/runtime/documents-drawer.tsx|sample": 1,
  "web/src/runtime/earlier-facts.tsx|sample": 1,
  "web/src/runtime/eligibility-scores.tsx|sample": 1,
  "web/src/runtime/employer.tsx|sample": 2,
  "web/src/runtime/filing-changes.tsx|sample": 1,
  "web/src/runtime/findings.tsx|sample": 2,
  "web/src/runtime/forms.tsx|sample": 1,
  "web/src/runtime/milestones.tsx|sample": 3,
  "web/src/runtime/privacy.tsx|example": 1,
  "web/src/runtime/questionnaire.tsx|sample": 3,
  "web/src/runtime/release-update.tsx|sample": 1,
  "web/src/runtime/representative-review.tsx|sample": 1,
  "web/src/runtime/stages.tsx|sample": 7,
  "web/src/runtime/submission.tsx|sample": 1,
  "web/src/runtime/team.tsx|sample": 1,
};

const words = (s) => s.replace(/\s+/g, " ").trim();
const callName = (e) => ts.isIdentifier(e) ? e.text : ts.isPropertyAccessExpression(e) ? e.name.text : ts.isNewExpression?.(e) ? callName(e.expression) : null;

/** Is this literal node code rather than words? */
function isCode(node) {
  let n = node, p = node.parent;
  // Climb through the wrappers a string can sit in and still be shown: a template, a conditional, ??, ||, &&, +, (), as.
  while (p && (ts.isTemplateSpan(p) || ts.isTemplateExpression(p) || ts.isConditionalExpression(p) && p.condition !== n || ts.isParenthesizedExpression(p) || ts.isAsExpression(p) || ts.isSatisfiesExpression?.(p)
    || ts.isBinaryExpression(p) && [ts.SyntaxKind.PlusToken, ts.SyntaxKind.QuestionQuestionToken, ts.SyntaxKind.BarBarToken, ts.SyntaxKind.AmpersandAmpersandToken].includes(p.operatorToken.kind))) { n = p; p = p.parent; }
  // An id list ({ rows: ["R1.26", …] }, { id: "P-12" }): ids the code reads, never shown as words.
  if (p && ts.isArrayLiteralExpression(p)) { n = p; p = p.parent; }
  if (!p) return false;
  if (ts.isPropertyAssignment(p) && p.initializer === n && ID_KEY.test(p.name.getText())) return true;
  if (ts.isImportDeclaration(p) || ts.isExportDeclaration(p) || ts.isLiteralTypeNode(p) || ts.isExternalModuleReference(p) || ts.isImportTypeNode?.(p)) return true;
  if (ts.isBinaryExpression(p) && [ts.SyntaxKind.EqualsEqualsEqualsToken, ts.SyntaxKind.ExclamationEqualsEqualsToken, ts.SyntaxKind.EqualsEqualsToken, ts.SyntaxKind.ExclamationEqualsToken, ts.SyntaxKind.InKeyword].includes(p.operatorToken.kind)) return true;
  if (ts.isCaseClause(p) || ts.isElementAccessExpression(p) && p.argumentExpression === n) return true;
  if ((ts.isPropertyAssignment(p) || ts.isPropertyDeclaration(p) || ts.isMethodDeclaration(p) || ts.isPropertySignature(p) || ts.isEnumMember(p)) && p.name === n) return true;
  if (ts.isComputedPropertyName(p)) return true;
  if (ts.isJsxExpression(p) && p.parent && ts.isJsxAttribute(p.parent)) return CODE_ATTR.test(p.parent.name.getText());
  if (ts.isJsxAttribute(p)) return CODE_ATTR.test(p.name.getText());
  if ((ts.isCallExpression(p) || ts.isNewExpression(p)) && p.expression !== n) {
    const c = callName(p.expression);
    if (!c) return false;
    if (CONSOLE_CALL.test(c)) return ts.isPropertyAccessExpression(p.expression) && ts.isIdentifier(p.expression.expression) && p.expression.expression.text === "console";
    return CODE_CALL.test(c);
  }
  if (ts.isTaggedTemplateExpression(p)) return true;
  return false;
}

/** Does an enclosing function read recording mode: an identifier useRecording, isRecording or recording in its code
 *  (identifiers only: a comment or a string naming the word does not count, review r1 I2)? */
const RECORDING = new Set(["useRecording", "isRecording", "recording"]);
function readsRecording(node) {
  const has = (n) => (ts.isIdentifier(n) && RECORDING.has(n.text)) || !!ts.forEachChild(n, (c) => has(c) || undefined);
  for (let p = node.parent; p && !ts.isSourceFile(p); p = p.parent) if (ts.isFunctionLike(p) && has(p)) return true;
  return false;
}

/** Findings in one file's code: [{ line, rule, found, why }]. */
export function lintFile(file, text) {
  const bad = [];
  const src = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, file.endsWith(".tsx") ? ts.ScriptKind.TSX : file.endsWith(".ts") ? ts.ScriptKind.TS : ts.ScriptKind.JS);
  const lineOf = (n) => src.getLineAndCharacterOfPosition(n.getStart(src)).line + 1;
  const check = (node, s) => {
    const w = words(s);
    if (!w) return;
    for (const [rule, r] of Object.entries(RULES)) {
      const m = w.match(r.re);
      if (!m) continue;
      if (rule === "sample" && readsRecording(node)) continue;
      bad.push({ line: lineOf(node), rule, found: m[0], text: w.slice(0, 120), why: r.why });
    }
    for (const d of DENY) { const m = w.match(d.re); if (m && d.where.test(file)) bad.push({ line: lineOf(node), rule: "deny", found: m[0], text: w.slice(0, 120), why: d.why }); }
  };
  const walk = (node) => {
    if (ts.isJsxText(node)) check(node, node.text);
    else if ((ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node) || ts.isTemplateHead(node) || ts.isTemplateMiddle(node) || ts.isTemplateTail(node)) && !isCode(ts.isTemplateHead(node) ? node.parent : ts.isTemplateMiddle(node) || ts.isTemplateTail(node) ? node.parent.parent : node)) check(node, node.text);
    ts.forEachChild(node, walk);
  };
  walk(src);
  return bad;
}

const files = (dir) => readdirSync(dir).flatMap((n) => { const p = join(dir, n); return statSync(p).isDirectory() ? (n === "__tests__" || n === "tests" ? [] : files(p)) : [p]; });
const wanted = (f) => /\.(tsx?|m?js|jsx)$/.test(f) && !f.endsWith(".d.ts") && !/\.(?:test|spec)\.[jt]sx?$/.test(f);
export const keyOf = (b) => `${b.file}|${b.rule}`;

/** { all, bad: findings over a file's allowed count (all of that file and rule), stale: allow lines whose count fell }. */
export function check(root = STUDIO, allow = ONLY === undefined ? ALLOW : Object.fromEntries(Object.entries(ALLOW).filter(([k]) => k.startsWith(`${ONLY}|`)))) {
  const all = files(join(root, AREA)).map((f) => relative(root, f)).filter(wanted).flatMap((f) => lintFile(f, readFileSync(join(root, f), "utf8")).map((b) => ({ file: f, ...b })));
  const count = {};
  for (const b of all) count[keyOf(b)] = (count[keyOf(b)] ?? 0) + 1;
  const bad = all.filter((b) => count[keyOf(b)] > (allow[keyOf(b)] ?? 0));
  const stale = Object.entries(allow).filter(([k, n]) => (count[k] ?? 0) < n).map(([k, n]) => `${k}: ${count[k] ?? 0}, listed ${n}`);
  return { all, bad, stale, count };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { all, bad, stale } = check();
  if (process.argv.includes("--all")) { for (const b of all) console.log(`  ${b.file}:${b.line}  [${b.rule}] ${b.found}  — ${b.text}`); console.log(`${all.length} findings (${all.length - bad.length} on the ${ALLOW_DATE} allow-list)`); process.exit(0); }
  if (process.argv.includes("--counts")) { const { count } = check(); for (const [k, n] of Object.entries(count).sort()) console.log(`  ${JSON.stringify(k)}: ${n},`); process.exit(0); }
  for (const b of bad) console.log(`  ${b.file}:${b.line}  [${b.rule}] ${b.found}: ${b.why}  — ${b.text}`);
  for (const k of stale) console.log(`  allow-list line now lower (lower or delete it): ${k}`);
  if (bad.length || stale.length) { console.log(`FAIL  copy lint: ${new Set(bad.map(keyOf)).size} files over their ${ALLOW_DATE} allow-list count (${bad.length} findings listed above), ${stale.length} allow-list lines to lower. Fix the words; never add an allow-list line for new code.`); process.exit(1); }
  console.log(`PASS  copy lint: no finding in ${AREA} off the ${ALLOW_DATE} allow-list (${Object.values(ALLOW).reduce((a, n) => a + n, 0)} listed for the UI lanes)`);
}
