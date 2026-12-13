// PL-9 part 1 (CR-353; research G10): the help centre at /help, public like Trust and Pricing (no sign-in, no route called).
// Built from the one typed list (help-entries.ts): no markdown package, no tour. Each entry is a section with its anchor
// (`/help#<id>`, where a "?" panel's "All help topics" lands) and its one same-tab link (P-993 (1)).
import * as React from "react";
import { Link, useLocation } from "react-router-dom";
import { Frame, useWhere } from "@/components/frame";
import { HELP } from "./help-entries";

function Place() { useWhere([{ label: "Help" }], null); return null; }

export function HelpPage() {
  const { hash } = useLocation();
  React.useEffect(() => { document.title = "Help · ExpatReady"; }, []);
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
        <nav aria-label="Help topics" className="mt-4">
          <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm">{HELP.map((e) => <li key={e.id}><a href={`#${e.id}`} className="inline-flex min-h-6 items-center text-text-link underline-offset-2 hover:underline">{e.title}</a></li>)}</ul>
        </nav>
        <div className="mt-6 flex flex-col gap-4">
          {HELP.map((e) => (
            <section key={e.id} id={e.id} aria-labelledby={`${e.id}-h`} className="scroll-mt-20 rounded-xl border border-border bg-surface-raised p-4" data-help-entry={e.id}>
              <h2 id={`${e.id}-h`} tabIndex={-1} className="text-base font-semibold outline-none">{e.title}</h2>
              <p className="text-xs text-text-muted">{e.where}</p>
              <div className="mt-2 flex flex-col gap-2 text-sm">{e.sentences.map((s) => <p key={s}>{s}</p>)}</div>
              <p className="mt-2 text-sm"><Link to={e.link.to} className="text-text-link underline-offset-2 hover:underline" data-help-entry-link={e.link.to}>{e.link.label}</Link></p>
            </section>
          ))}
        </div>
      </section>
    </Frame>
  );
}
