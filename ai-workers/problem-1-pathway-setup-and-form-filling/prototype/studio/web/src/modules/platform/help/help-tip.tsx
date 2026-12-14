// PL-9 part 1 (CR-353; research G10): the "?" beside a complex step. One ghost icon button named "Help: <title>" opens a
// right side panel (the team's Panel, P-48) with the step's 2 to 5 sentences, its one link and a link to the help centre.
// Escape, the X or Close shut it and focus goes back to the "?" (WCAG 2.4.3). Links open in the same tab (P-993 (1)) and
// close the panel. Brand: the team's controls and tokens only (P-994). Placed by one line per screen: <HelpTip id="…" />.
import * as React from "react";
import { Link } from "react-router-dom";
import { Button, Panel } from "@/components/ui/controls";
import { Tip, TipProvider } from "@/components/status";   // PL22-K5-PLAIN (QA-1121, BIC-14): the tip opens on hover and on keyboard focus, which a bare title does not
import { helpEntry } from "./help-entries";

export function HelpTip({ id }: { id: string }) {
  const e = helpEntry(id);
  const [open, setOpen] = React.useState(false), btn = React.useRef<HTMLButtonElement>(null);
  const label = `Help: ${e.title}`;
  return (
    <>
      <TipProvider><Tip tip={label}><Button ref={btn} type="button" variant="ghost" size="sm" className="size-8 shrink-0 rounded-full p-0 text-text-muted" aria-label={label} aria-haspopup="dialog" onClick={() => setOpen(true)} data-help-tip={e.id}>
        <span aria-hidden className="text-sm font-semibold">?</span>
      </Button></Tip></TipProvider>
      <Panel open={open} onOpenChange={setOpen} returnFocus={() => btn.current} title={e.title} description={e.where}
        footer={<Button variant="ghost" onClick={() => setOpen(false)}>Close</Button>}>
        <div className="flex flex-col gap-3 text-sm" data-help-panel={e.id}>
          {e.sentences.map((s) => <p key={s}>{s}</p>)}
          <p><Link to={e.link.to} className="text-text-link underline-offset-2 hover:underline" onClick={() => setOpen(false)} data-help-link>{e.link.label}</Link></p>
          <p className="border-t border-border pt-3 text-text-muted"><Link to={`/help#${e.id}`} className="text-text-link underline-offset-2 hover:underline" onClick={() => setOpen(false)} data-help-centre-link>All help topics</Link></p>
        </div>
      </Panel>
    </>
  );
}
