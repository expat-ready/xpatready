// AG18-CLOSEDa (R1.35; CR-560 part a; AG-18-10; concept screens/PF-10s/concept-addendum-ag18-closeda.md §3): the program
// names of a file, grouped, with a suggestion per group. Pure code, no database: the engine (engine.ts) reads the file and
// the firm's lists and calls these.
//   BR-1 each distinct name (trimmed, as first written) once; names equal ignoring case, spaces and punctuation are one group.
//   BR-2 a short name (2-6 letters, ignoring case, spaces and punctuation) that spells the first letters of the words of
//        exactly one other group's name joins that group (the file's own names only; no list of short forms of our own).
//        Suggestion: EXACT when a name equals a program's or a service's label under BR-1 (NEAR when the group was joined
//        by the initials rule); NEAR when a label and a name match by the same initials rule; none otherwise.
//   BR-7 a saved map's groups come back as they were saved (a split kept); a name not in it is grouped among the new names.
import type { ImportProgramOption, ImportServiceOption, ProgramGroup, ProgramTo } from "../../../../ports/import-target.ts";

export type NameCount = { name: string; rows: number };
export type Suggestion = { kind: "EXACT" | "NEAR"; to: Exclude<ProgramTo, null>; label: string };
export type NameGroup = { names: NameCount[]; joinedByInitials: boolean; saved: ProgramGroup | null };

/** BR-1's comparison form: lower case, letters and digits only. */
export const norm = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
/** The first letters of a name's words (two words at least, else ""). */
export const initials = (s: string) => { const w = s.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean); return w.length >= 2 ? w.map((x) => [...x][0]).join("") : ""; };
/** BR-2's short form: 2-6 letters once case, spaces and punctuation are set aside. */
export const isShort = (s: string) => /^\p{L}{2,6}$/u.test(norm(s));

/** Each distinct trimmed name of the column with its row count, in the order the file first names it (empty cells left out). */
export function programNames(cells: readonly string[]): NameCount[] {
  const out = new Map<string, number>();
  for (const c of cells) { const n = c.trim(); if (n) out.set(n, (out.get(n) ?? 0) + 1); }
  return [...out].map(([name, rows]) => ({ name, rows }));
}

/** Groups the file's names: first the saved map's groups (BR-7, only the names this file has), then the rest by BR-1 and BR-2. */
export function groupNames(names: readonly NameCount[], saved: readonly ProgramGroup[] = []): NameGroup[] {
  const out: NameGroup[] = [], placed = new Set<string>(), byName = new Map(names.map((n) => [n.name, n]));
  for (const g of saved) {
    const mine = [...new Set(g.names)].filter((n) => byName.has(n) && !placed.has(n));
    if (!mine.length) continue;
    mine.forEach((n) => placed.add(n));
    out.push({ names: names.filter((n) => mine.includes(n.name)), joinedByInitials: false, saved: g });
  }
  const fresh: NameGroup[] = [], byNorm = new Map<string, NameGroup>();
  for (const n of names) {
    if (placed.has(n.name)) continue;
    const k = norm(n.name) || n.name;
    const g = byNorm.get(k);
    if (g) g.names.push(n); else { const ng = { names: [n], joinedByInitials: false, saved: null }; byNorm.set(k, ng); fresh.push(ng); }
  }
  // BR-2: a short group joins the one other group whose (multi-word) name it spells; two such groups: it stays apart.
  for (const g of [...fresh]) {
    const k = norm(g.names[0].name);
    if (!isShort(g.names[0].name)) continue;
    const hits = fresh.filter((o) => o !== g && o.names.some((n) => initials(n.name) === k));
    if (hits.length !== 1) continue;
    hits[0].names.push(...g.names); hits[0].joinedByInitials = true;
    fresh.splice(fresh.indexOf(g), 1);
  }
  return [...out, ...fresh];
}

/** The suggestion for one group (BR-2), from the firm's programs first, then its services. */
export function suggestFor(g: Pick<NameGroup, "names" | "joinedByInitials">, programs: readonly ImportProgramOption[], services: readonly ImportServiceOption[]): Suggestion | null {
  const options: { label: string; to: Exclude<ProgramTo, null> }[] = [
    ...programs.map((p) => ({ label: p.label, to: { kind: "PROGRAM" as const, key: p.key, version: p.version } })),
    ...services.map((s) => ({ label: s.label, to: { kind: "SERVICE" as const, id: s.id } })),
  ];
  const norms = new Set(g.names.map((n) => norm(n.name)));
  const exact = options.find((o) => norms.has(norm(o.label)));
  if (exact) return { kind: g.joinedByInitials ? "NEAR" : "EXACT", to: exact.to, label: exact.label };
  const near = options.find((o) => g.names.some((n) => (isShort(n.name) && initials(o.label) === norm(n.name)) || (isShort(o.label) && initials(n.name) === norm(o.label))));
  return near ? { kind: "NEAR", to: near.to, label: near.label } : null;
}

/** "PROGRAM:<key>" or "SERVICE:<id>": what check() receives for a confirmed group (null: nothing). */
export const pickOf = (to: ProgramTo): string | null => (!to ? null : to.kind === "PROGRAM" ? `PROGRAM:${to.key}` : `SERVICE:${to.id}`);

/** Each name of the map → what its rows are imported as; an unconfirmed group maps to nothing (BR-3). */
export function picksOf(groups: readonly ProgramGroup[]): Map<string, string | null> {
  const out = new Map<string, string | null>();
  for (const g of groups) for (const n of g.names) if (!out.has(n)) out.set(n, g.confirmed ? pickOf(g.to) : null);
  return out;
}

/** The map in one canonical form for the dry run's hash: groups and names sorted, keys in a fixed order. */
export function canonicalGroups(groups: readonly ProgramGroup[]) {
  const to = (t: ProgramTo) => (!t ? null : t.kind === "PROGRAM" ? { kind: t.kind, key: t.key, version: t.version ?? null } : { kind: t.kind, id: t.id.toLowerCase() });
  return groups.map((g) => ({ names: [...g.names].sort(), to: to(g.to), confirmed: g.confirmed })).sort((a, b) => (a.names[0] < b.names[0] ? -1 : a.names[0] > b.names[0] ? 1 : 0));
}
