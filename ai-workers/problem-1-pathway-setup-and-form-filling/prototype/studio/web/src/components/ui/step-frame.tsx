// ADOPT-28 (CR-893; R1.35 import, R1.29 duplicates and merge): one shared step frame for multi-step flows. Before it, the
// import flow (platform/import/import-flow.tsx) and the duplicate merge dialog (front-office/duplicates/merge-dialog.tsx)
// each drew their own steps. The frame is a set of slots a flow places where its layout needs them (the merge dialog puts
// the list in the dialog's description and the actions in its footer; the import page puts the list under its h1):
//   StepFrame.List     the step list: an <ol aria-label="Steps">, the current step marked aria-current="step"
//   StepFrame.Heading  "Step n of N: name", which takes focus on each move (never on the first view), and the polite live
//                      line that says the same words once a move has happened
//   StepFrame.Focus    for a flow whose heading is its own (the import page's h1): focus goes to [data-step-heading] on
//                      each change of `k`, not on the first view
//   StepFrame.Actions  the Back / Next / Finish slots (and Cancel): Back from the second step, Next before the last,
//                      the flow's own Finish button on the last
// Same look as each flow had: `look="pills"` is the import page's rounded steps, `look="plain"` the dialog's "1 · name".
import * as React from "react";
import { Button } from "@/components/ui/controls";
import { cn } from "@/lib/utils";

export type StepLook = "plain" | "pills";

/** The step list; `at` counts from 0. A value past the last step marks none current. */
export function StepList({ steps, at, look = "plain", className }: { steps: readonly string[]; at: number; look?: StepLook; className?: string }) {
  return (
    <ol aria-label="Steps" className={cn(look === "pills" ? "flex flex-wrap gap-2 text-sm" : "flex flex-wrap gap-3", className)}>
      {steps.map((s, i) => (
        <li key={`${i}-${s}`} aria-current={i === at ? "step" : undefined}
          className={look === "pills"
            ? cn("rounded-full border px-3 py-1", i === at ? "border-primary bg-primary/10 font-medium text-text-link" : i < at ? "border-border text-text" : "border-border text-text-muted")
            : i === at ? "font-semibold text-text" : undefined}>
          {look === "pills" ? `${i + 1}. ${s}` : `${i + 1} · ${s}`}
        </li>
      ))}
    </ol>
  );
}

/** The words a step is named and announced by: "Step 2 of 3: What moves". */
export const stepWords = (steps: readonly string[], at: number) => `Step ${at + 1} of ${steps.length}: ${steps[at]}`;

/** "Step n of N: name" as a heading that takes focus when the step changes after a move, so a held Enter never runs past
 *  a step (the focus leaves the button that changes under the finger), and the polite live line that announces it. */
export function StepHeading({ steps, at, moved, className }: { steps: readonly string[]; at: number; /** a move has happened since the flow opened */ moved: boolean; className?: string }) {
  const ref = React.useRef<HTMLHeadingElement | null>(null);
  // Focus moves only when the step itself changes after a move (break r1 m1): never when the heading is first drawn, so a
  // flow that mounts it after a move keeps focus on its first field.
  const shown = React.useRef(at);
  React.useEffect(() => { if (shown.current === at) return; shown.current = at; if (moved) ref.current?.focus(); }, [at, moved]);
  return <>
    <h3 ref={ref} tabIndex={-1} data-step-heading className={cn("font-medium outline-none", className)}>{stepWords(steps, at)}</h3>
    <p className="sr-only" aria-live="polite">{moved ? stepWords(steps, at) : ""}</p>
  </>;
}

/** For a flow whose heading is its own: after `k` changes, focus goes to the [data-step-heading] element, so a keyboard
 *  or screen-reader user hears where they are; not on the first view. */
export function StepFocus({ k }: { k: string }) {
  const first = React.useRef(true);
  React.useEffect(() => { if (first.current) { first.current = false; return; } document.querySelector<HTMLElement>("[data-step-heading]")?.focus(); }, [k]);
  return null;
}

/** Cancel, then Back (from the second step), then Next (before the last) or the flow's own Finish button (on the last).
 *  Next and Finish are different elements, so focus never stays on a button whose meaning changed. */
export function StepActions({ at, count, busy = false, onCancel, onBack, onNext, nextDisabled = false, finish }: {
  at: number; count: number; /** the finish is being sent: Cancel and Back wait */ busy?: boolean;
  onCancel: () => void; onBack: () => void; onNext: () => void; nextDisabled?: boolean; finish: React.ReactNode;
}) {
  return <>
    <Button variant="ghost" disabled={busy} onClick={onCancel}>Cancel</Button>
    {at > 0 ? <Button variant="outline" disabled={busy} onClick={onBack}>Back</Button> : null}
    {at < count - 1 ? <Button key="next" disabled={nextDisabled} onClick={onNext}>Next</Button> : <React.Fragment key="finish">{finish}</React.Fragment>}
  </>;
}

/** The frame's slots under one name. */
export const StepFrame = { List: StepList, Heading: StepHeading, Focus: StepFocus, Actions: StepActions } as const;
