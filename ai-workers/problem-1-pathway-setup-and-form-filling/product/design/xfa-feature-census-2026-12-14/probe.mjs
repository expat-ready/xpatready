// XFA feature census (B170j-0): asks the engine's OWN code, built unchanged from packages/xfa-engine, which feature
// instances of each edition it supports today. Read-only; not app code. Usage: node probe.mjs <engine dir> <work dir> <edition>...
// For each <work dir>/<edition>/template.xml it writes <work dir>/<edition>/probe.json:
//  * gate: every template node the engine's load gate (model/template/gate.ts assertSupported) refuses, by feature,
//    found by running assertSupported on a one-node model per node (the real gate stops at the first; this lists all);
//  * pictures: every <picture> compiled by the engine's compilePicture (model/picture), ok or the engine's message;
//  * scripts: every <script>: language, where it sits, and for JavaScript the parse the engine uses (acorn, ecmaVersion 3,
//    runtime/free-names.ts and script/script-object.ts) plus a modern parse, and the dotted member chains it uses
//    (xfa.host.messageBox, app.alert, this.resolveNode, ...); a script object counts as data only when the engine's own
//    looksLikeMarkup says so (model/template/scripts.ts); for FormCalc the engine's isBareSomReference;
//  * layout: every subform, exclGroup and field the layout layer would not model (layout/box/unsupported.ts rules:
//    lr-tb, rl-tb, rl-row, colSpan other than 1, overflow, comb; and layout/box/build.ts: a rotated container with children),
//    checked on the template node by the same rules;
//  * also into gate: the merge's own load checks, per node: model/form/locale.ts assertSupportedLocales (a num or date
//    picture in a locale other than English), model/form/bind-items.ts assertBindItemsSupported, and parseSom on every
//    explicit bind ref (model/som). (Checks added after review round 1 of PR 7034.)
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

const [engine, work, ...editions] = process.argv.slice(2);
const imp = (p) => import(pathToFileURL(`${engine}/dist/${p}`).href);
const { parseTemplate, assertSupported, diagnosticPath, isBareSomReference } = await imp('model/template/index.js');
const { compilePicture } = await imp('model/picture/index.js');
const { looksLikeMarkup } = await imp('model/template/scripts.js');
const { assertSupportedLocales } = await imp('model/form/locale.js');
const { assertBindItemsSupported } = await imp('model/form/bind-items.js');
const { parseSom } = await imp('model/som/index.js');
const { parse } = createRequire(`${engine}/package.json`)('acorn');

const JS = 'application/x-javascript';
const FC = 'application/x-formcalc';

/** Dotted member chains of a JavaScript AST: `a.b.c` from MemberExpressions with identifier roots (incl. `this`). */
function chains(ast) {
  const found = new Map();
  const callees = new Set();
  const stack = [ast];
  const chainOf = (n) => {
    const parts = [];
    while (n && n.type === 'MemberExpression') {
      if (n.computed) parts.unshift(n.property.type === 'Literal' ? `[${typeof n.property.value === 'number' ? 'n' : JSON.stringify(n.property.value)}]` : '[expr]');
      else parts.unshift(n.property.name);
      n = n.object;
    }
    if (!n) return undefined;
    if (n.type === 'Identifier') parts.unshift(n.name);
    else if (n.type === 'ThisExpression') parts.unshift('this');
    else if (n.type === 'CallExpression') parts.unshift('(call)');
    else parts.unshift(`(${n.type})`);
    return parts.join('.');
  };
  const parents = new WeakMap();
  while (stack.length) {
    const n = stack.pop();
    if (!n || typeof n !== 'object') continue;
    if (Array.isArray(n)) { for (const c of n) { stack.push(c); } continue; }
    if (typeof n.type !== 'string') continue;
    if (n.type === 'MemberExpression' && !(parents.get(n)?.type === 'MemberExpression' && parents.get(n).object === n)) {
      const c = chainOf(n);
      if (c) found.set(c, (found.get(c) ?? 0) + 1);
    }
    if (n.type === 'CallExpression') {
      if (n.callee.type === 'MemberExpression' && !n.callee.computed) callees.add(n.callee.property.name);
      else if (n.callee.type === 'Identifier') callees.add(n.callee.name + '()');
    }
    for (const [k, v] of Object.entries(n)) {
      if (k === 'loc' || k === 'start' || k === 'end') continue;
      if (v && typeof v === 'object') {
        if (Array.isArray(v)) v.forEach((c) => c && typeof c === 'object' && parents.set(c, n));
        else parents.set(v, n);
        stack.push(v);
      }
    }
  }
  return { chains: Object.fromEntries(found), callees: [...callees].sort() };
}

function jsParse(text, ecmaVersion) {
  try {
    return { ok: true, ast: parse(text, { ecmaVersion, sourceType: 'script', allowReturnOutsideFunction: ecmaVersion !== 3 }) };
  } catch (e) {
    return { ok: false, error: String(e.message).slice(0, 160) };
  }
}

const LAYOUT_REFUSED = new Set(['lr-tb', 'rl-tb', 'rl-row']);
for (const ed of editions) {
  const xml = readFileSync(`${work}/${ed}/template.xml`, 'utf8');
  const model = parseTemplate(xml);
  const gate = {};
  const pictures = [];
  const scripts = [];
  const layout = {};
  const note = (bag, key, node) => {
    bag[key] ??= { count: 0, first: diagnosticPath(node) };
    bag[key].count += 1;
  };
  for (const node of model.nodes) {
    try {
      assertSupported({ namespace: model.namespace, nodes: [node] });
    } catch (e) {
      const feature = String(e.message).replace(/^Unsupported XFA feature: /, '').replace(/ at .*$/s, '');
      note(gate, feature, node);
    }
    if (node.className === 'picture') {
      try { assertSupportedLocales({ namespace: model.namespace, nodes: [node] }); } catch (e) {
        note(gate, String(e.message).replace(/^Unsupported XFA feature: /, '').replace(/ at .*$/s, ''), node);
      }
    }
    if (node.className === 'field') {
      try { assertBindItemsSupported({ template: node }); } catch (e) { note(gate, String(e.message).replace(/^Unsupported XFA feature: /, '').replace(/ "[^"]*"$/, ''), node); }
    }
    if (node.className === 'bind' && (node.attr('ref') ?? '').trim() !== '') {
      try { parseSom(node.attr('ref').trim()); } catch (e) { note(gate, 'bind ref SOM the resolver refuses: ' + String(e.message).replace(/^Unsupported XFA feature: SOM expression "[^"]*": /, ''), node); }
    }
    if (node.className === 'picture') {
      const ctx = node.parent?.className ?? '?';
      const src = node.content.trim();
      if (src === '') continue;
      let ok = true; let error;
      try { compilePicture(src); } catch (e) { ok = false; error = String(e.message).replace(/^Unsupported XFA feature: picture /, ''); }
      pictures.push({ context: ctx, source: src, ok, error, at: diagnosticPath(node) });
    }
    if (['subform', 'exclGroup', 'field', 'draw'].includes(node.className)) {
      const mode = node.attr('layout');
      if ((node.className === 'subform' || node.className === 'exclGroup') && LAYOUT_REFUSED.has(mode)) note(layout, `layout="${mode}"`, node);
      const colSpan = node.attr('colSpan')?.trim();
      if (colSpan && colSpan !== '1') note(layout, 'colSpan other than 1', node);
      if (node.children.some((c) => c.className === 'overflow')) note(layout, 'overflow', node);
      const widget = node.children.find((c) => c.className === 'ui')?.children.find((c) => c.className !== 'extras' && c.className !== 'picture');
      if (widget?.children.some((c) => c.className === 'comb')) note(layout, 'comb', node);
      const rotate = Number(node.attr('rotate') ?? '0');
      const boxed = node.children.some((c) => ['subform', 'exclGroup', 'field', 'draw', 'area', 'subformSet'].includes(c.className));
      if (node.className !== 'field' && node.className !== 'draw' && rotate % 360 !== 0 && boxed) note(layout, 'rotated container with children', node);
    }
    if (node.className === 'script') {
      const ct = (node.attr('contentType') ?? '').trim().toLowerCase() || FC;
      const host = node.parent?.className ?? '?';
      const text = node.content;
      const s = { host, activity: host === 'event' ? node.parent.attr('activity') ?? '' : host, ref: host === 'event' ? node.parent.attr('ref') ?? '' : '', runAt: node.attr('runAt') ?? 'client', contentType: ct, chars: text.length, at: diagnosticPath(node) };
      if (host === 'variables') s.name = node.attr('name') ?? '';
      if (host === 'variables' && looksLikeMarkup(text)) s.kind = 'data';
      else if (ct === JS) {
        s.kind = 'javascript';
        const es3 = jsParse(text, 3); const modern = jsParse(text, 'latest');
        s.es3 = es3.ok; if (!es3.ok) s.es3Error = es3.error;
        s.modern = modern.ok; if (!modern.ok) s.modernError = modern.error;
        if (modern.ok) Object.assign(s, chains(modern.ast));
      } else if (ct === FC) {
        s.kind = 'formcalc'; s.text = text; s.bareSom = text.trim() === '' || isBareSomReference(text.trim());
      } else s.kind = 'other';
      scripts.push(s);
    }
  }
  writeFileSync(`${work}/${ed}/probe.json`, JSON.stringify({ namespace: model.namespace, nodes: model.nodes.length, gate, pictures, scripts, layout }));
  console.log(`${ed}: ${model.nodes.length} nodes, ${Object.keys(gate).length} gate features, ${pictures.length} pictures, ${scripts.length} scripts`);
}
