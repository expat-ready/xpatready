// QA-1078 (with tests/check_qa1078_typed_address_tabs_browser.ts): joinKept (web/src/components/workspace.tsx), the tabs
// once a person's kept tabs join a page built before their session came back. Each case, its pass and its fail:
//   pass: the shown tab keeps the typed address and its kept copy (same id, old address) never joins (fails on main: one
//         id twice, the old address drawn: /account after /cases showed the case list);
//   pass: a background tab moved since the last full load takes the person's newer address (review r1);
//   pass: two background tabs that swapped addresses each take their newer one (Copilot on #6520);
//   pass: a kept tab that is not here joins; nothing to change answers null;
//   pass: a mounted background tab keeps its page (Lead 22's sign-in in place); an unmounted tab whose address another
//         now shows is dropped;
//   fail-guard: never one id twice, never one address twice, in any case.
// No browser, no server, no database, US$0.
//   tsx --tsconfig studio/web/tsconfig.json studio/tests/check_qa1078_join_kept.ts
import { NavigationType } from "react-router-dom";
import { joinKept, type Tab } from "../web/src/components/workspace-tabs.ts";

let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail)}` : ""}`); };
const ON = new Set(["A"]);
const tab = (id: string, path: string): Tab => ({ id, path, title: path, nav: 0, type: NavigationType.Pop, scroll: 0 });
const paths = (ts: Tab[] | null) => (ts ?? []).map((t) => `${t.id}=${t.path}`);
const once = (ts: Tab[] | null) => { const l = ts ?? []; return new Set(l.map((t) => t.id)).size === l.length && new Set(l.map((t) => t.path)).size === l.length; };

// The walk's case: A was at /cases, the person typed /account; the kept list still has A at /cases.
const typed = joinKept([tab("A", "/account")], ON, [tab("A", "/cases")]);
ok("pass (typed address after a full load): the shown tab keeps /account; its kept copy at /cases never joins", typed === null, paths(typed));
const typedMore = joinKept([tab("A", "/account")], ON, [tab("A", "/cases"), tab("P", "/home")]);
ok("pass: a kept tab not shown here joins, after the shown tab", JSON.stringify(paths(typedMore)) === JSON.stringify(["A=/account", "P=/home"]), paths(typedMore));

// Review r1: B moved since the last full load.
const moved = joinKept([tab("A", "/account"), tab("B", "/account/licence")], ON, [tab("A", "/account"), tab("B", "/home")]);
ok("pass (a background tab moved since the last load): B takes the person's newer address", JSON.stringify(paths(moved)) === JSON.stringify(["A=/account", "B=/home"]), paths(moved));

// Copilot on #6520: B and C swapped.
const swapped = joinKept([tab("A", "/account"), tab("B", "/home"), tab("C", "/account/licence")], ON, [tab("A", "/account"), tab("B", "/account/licence"), tab("C", "/home")]);
ok("pass (two background tabs swapped addresses): each takes its newer one", JSON.stringify(paths(swapped)) === JSON.stringify(["A=/account", "B=/account/licence", "C=/home"]), paths(swapped));

// A background tab's newer address is the shown tab's: the shown tab wins and that tab (not mounted) is dropped.
const clash = joinKept([tab("A", "/account"), tab("B", "/home")], ON, [tab("B", "/account")]);
ok("pass: a background tab whose newer address the shown tab shows keeps its own, the shown tab keeps /account: nothing changes (null)", clash === null, paths(clash));
// Fresh review r4 n1 (Lead 22's sign-in in place): a mounted background tab keeps its page, its kept copy never moves it.
const mounted = joinKept([tab("A", "/account"), tab("B", "/platform/staff")], new Set(["A", "B"]), [tab("B", "/home"), tab("P", "/platform/staff")]);
ok("pass (a mounted background tab): B keeps its page and a kept tab at B's address does not join: nothing changes (null)", mounted === null, paths(mounted));
const unmountedDrop = joinKept([tab("A", "/account"), tab("B", "/home"), tab("C", "/platform/staff")], ON, [tab("B", "/platform/staff")]);
ok("pass (dropped): an unmounted tab whose address another tab now shows goes; each address once", JSON.stringify(paths(unmountedDrop)) === JSON.stringify(["A=/account", "B=/platform/staff"]), paths(unmountedDrop));
const nothing = joinKept([tab("A", "/account"), tab("B", "/home")], ON, [tab("A", "/account"), tab("B", "/home")]);
ok("pass: the same tabs kept: nothing changes (null)", nothing === null, paths(nothing));
// A kept list with one id twice, or one address twice (an older page's).
const dup = joinKept([tab("A", "/account")], ON, [tab("P", "/home"), tab("P", "/platform/staff"), tab("Q", "/home")]);
ok("fail-guard (a kept list with one id twice and one address twice): each once", JSON.stringify(paths(dup)) === JSON.stringify(["A=/account", "P=/home"]), paths(dup));
ok("fail-guard: never one id or one address twice in any case", [typed, typedMore, moved, swapped, clash, mounted, unmountedDrop, nothing, dup].every(once), [typed, typedMore, moved, swapped, clash, mounted, unmountedDrop, nothing, dup].map(paths));

console.log(`\n${pass}/${pass + fail} passed`);
process.exit(fail ? 1 : 0);
