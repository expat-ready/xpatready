// PL-9 part 1 (CR-353; research G10): the help centre at /help, public like Trust and Pricing (no sign-in, no route called).
// Built from the one typed list (help-entries.ts): no markdown package, no tour. Each entry is a section with its anchor
// (`/help#<id>`, where a "?" panel's "All help topics" lands) and its one same-tab link (P-993 (1)).
// QA-1128 (CL-C, UXL-06: about 7 equal choices at most): the topics come in named groups, each a short list with its own
// heading, and the entries below follow the same groups. A group is a run of entries next to each other in HELP, so the
// entries keep the list's order (PL-9 H4); an entry with no group here joins "More topics", never dropped.
import * as React from "react";
import { Link, useLocation } from "react-router-dom";
import { Frame, useWhere } from "@/components/frame";
import { AREA_NAMES, usePageTitle } from "@/lib/page-title";
import { HELP, type HelpEntry } from "./help-entries";

/** Each topic's group, by the entry's id; the words are the area names people see on screen (PRODUCT §4). */
const GROUP_OF: Record<string, string> = {
  "pricing": "Plans and signing up", "sign-up": "Plans and signing up",
  "home-needs-you": "Home and front office", "pipeline": "Home and front office", "conflict-check": "Home and front office",
  "retainer-check": "Home and front office", "client-sign": "Home and front office",
  "case-overview": AREA_NAMES.cases, "questionnaire": AREA_NAMES.cases, "your-questions": AREA_NAMES.cases,
  "form-status": AREA_NAMES.cases, "submission": AREA_NAMES.cases,
  "release-pin": AREA_NAMES.studio,
  "trust": "My account",
};
export const MORE_TOPICS = "More topics";
/** UXL-06: at most this many equal choices in one group. */
export const MOST_IN_GROUP = 7;
export type HelpGroup = { name: string; id: string; entries: HelpEntry[] };
const slug = (s: string) => `help-group-${s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}`;

/** HELP in runs of one group each, in the list's order. A run never holds more than MOST_IN_GROUP entries, and a name
 *  shown twice (a full run, or the same group further down the list) is numbered: "Cases (2)". */
export function helpGroups(list: readonly HelpEntry[] = HELP): HelpGroup[] {
  const out: (HelpGroup & { base: string })[] = [], seen = new Map<string, number>();
  for (const e of list) {
    const base = GROUP_OF[e.id] ?? MORE_TOPICS, last = out[out.length - 1];
    if (last && last.base === base && last.entries.length < MOST_IN_GROUP) { last.entries.push(e); continue; }
    const n = (seen.get(base) ?? 0) + 1; seen.set(base, n);
    const name = n === 1 ? base : `${base} (${n})`;
    out.push({ base, name, id: slug(name), entries: [e] });
  }
  return out.map(({ name, id, entries }) => ({ name, id, entries }));
}

function Place() { useWhere([{ label: "Help" }], null); return null; }

export function HelpPage() {
  const { hash } = useLocation();
  const groups = React.useMemo(() => helpGroups(), []);
  usePageTitle("Help");   // "Help · ExpatReady", through the one title rule (fresh review Nit 2)
  // A "?" panel's "All help topics" opens /help#<id>: that entry's heading takes focus, so the reader starts there.
  // After the frame's own first paint (a frame may move focus as a page opens), so the entry keeps it.
  React.useEffect(() => {
    if (!hash) return;
    const id = requestAnimationFrame(() => { let key = hash.slice(1); try { key = decodeURIComponent(key); } catch { /* a malformed address: read it as typed */ } const el = document.getElementById(`${key}-h`); if (el) { el.focus({ preventScroll: true }); el.scrollIntoView({ block: "start" }); } });
    return () => cancelAnimationFrame(id);
  }, [hash]);
  return (
    <Frame area="outside" title="Help">
      <Place />
      <section aria-labelledby="help-h" className="mx-auto mt-6 max-w-3xl" data-help-centre>
        <h1 id="help-h" className="text-2xl font-semibold">Help</h1>
        <p className="mt-1 text-sm text-text-muted">What each step does, in a few sentences. The "?" beside a step opens the same help.</p>
        <nav aria-label="Help topics" className="mt-4" data-help-topics>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {groups.map((g) => (
              // The group's name labels its list here; the headings are the groups' own, below (one outline, no repeats).
              <div key={g.id} data-help-topic-group={g.name}>
                <p id={`${g.id}-nav`} className="text-sm font-semibold">{g.name}</p>
                <ul aria-labelledby={`${g.id}-nav`} className="mt-1 flex flex-col gap-1 text-sm">{g.entries.map((e) => <li key={e.id}><a href={`#${e.id}`} className="inline-flex min-h-6 items-center text-text-link underline-offset-2 hover:underline">{e.title}</a></li>)}</ul>
              </div>
            ))}
          </div>
        </nav>
        <div className="mt-6 flex flex-col gap-6">
          {groups.map((g) => (
            <section key={g.id} aria-labelledby={g.id} className="flex flex-col gap-4" data-help-group={g.name}>
              <h2 id={g.id} className="text-lg font-semibold">{g.name}</h2>
              {g.entries.map((e) => (
                <section key={e.id} id={e.id} aria-labelledby={`${e.id}-h`} className="scroll-mt-20 rounded-xl border border-border bg-surface-raised p-4" data-help-entry={e.id}>
                  <h3 id={`${e.id}-h`} tabIndex={-1} className="text-base font-semibold outline-none">{e.title}</h3>
                  <p className="text-xs text-text-muted">{e.where}</p>
                  <div className="mt-2 flex flex-col gap-2 text-sm">{e.sentences.map((t) => <p key={t}>{t}</p>)}</div>
                  <p className="mt-2 text-sm"><Link to={e.link.to} className="text-text-link underline-offset-2 hover:underline" data-help-entry-link={e.link.to}>{e.link.label}</Link></p>
                </section>
              ))}
            </section>
          ))}
        </div>
      </section>
    </Frame>
  );
}
