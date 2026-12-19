// UI-8b (UI-SHELL-POLISH concept §11.1 "Dialog pattern", P-1078; gap G21): the parts every right panel that collects
// values shares, taken from Open a case (UI-8, runtime/cases.tsx): sections as bordered groups with a one-line purpose,
// "(optional)" said in words, and the "There is a problem" summary at the top (GOV.UK error summary: focus moves to it
// when it appears, each line links to its field with the same words shown under that field, BIC-13).
import * as React from "react";

/** A section of a panel's form: a bordered group with its legend and one line of purpose. `name` marks it for tests. */
export function PanelGroup({ legend, purpose, name, children, className = "", ...rest }: { legend: React.ReactNode; purpose?: React.ReactNode; name: string; children: React.ReactNode; className?: string } & Omit<React.ComponentProps<"fieldset">, "children">) {
  return (
    <fieldset {...rest} className={`min-w-0 space-y-3 rounded-lg border border-border p-4 ${className}`} data-panel-group={name}>
      <legend className="float-left mb-0! flex w-full items-center gap-2 text-base font-semibold">{legend}</legend>
      {purpose ? <p className="clear-left mt-1! text-xs text-text-muted" data-panel-group-purpose>{purpose}</p> : <div className="clear-left" />}
      {children}
    </fieldset>
  );
}

/** A label with "(optional)" in words, in the muted tone (§11.1). */
export const optional = (label: string) => <>{label} <span className="font-normal text-text-muted">(optional)</span></>;

/** One problem: its words, and the id of the field it is about (none: said without a link). */
export type Problem = { message: string; target?: string; key?: string };

/** "There is a problem" at the top of a panel's form. Focus moves to it each time a new list of problems arrives
 *  (`shown` changes); a line with a target is a link that focuses that field. Nothing shows while the list is empty. */
export function ErrorSummary({ problems, shown, title = "There is a problem", children }: { problems: Problem[]; shown: number; title?: string; children?: React.ReactNode }) {
  const box = React.useRef<HTMLDivElement>(null);
  const hid = React.useId();
  React.useEffect(() => { if (shown && (problems.length || children)) box.current?.focus(); }, [shown]);   // eslint-disable-line react-hooks/exhaustive-deps -- once per refusal
  if (!problems.length && !children) return null;
  const seen = problems.filter((x, i, all) => all.findIndex((y) => y.message === x.message && y.target === x.target) === i);
  return (
    <div ref={box} tabIndex={-1} role="alert" aria-labelledby={hid} className="rounded-lg border-l-[3px] border-danger bg-danger/10 px-4 py-3 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50" data-error-summary>
      <h3 id={hid} className="text-sm font-semibold text-text-danger">{title}</h3>
      {seen.length ? <ul className="mt-1 space-y-1 text-sm [overflow-wrap:anywhere]">{seen.map((x) => (
        <li key={`${x.target ?? ""}:${x.message}`}>{x.target
          ? <a href={`#${x.target}`} className="font-medium text-text-danger underline" data-error-summary-link={x.key ?? x.target}
              onClick={(e) => { e.preventDefault(); const el = document.getElementById(x.target!); el?.focus(); el?.scrollIntoView({ block: "center" }); }}>{x.message}</a>
          : <span className="text-text-danger" data-error-summary-line>{x.message}</span>}</li>
      ))}</ul> : null}
      {children ? <div className="mt-2 text-sm">{children}</div> : null}
    </div>
  );
}
