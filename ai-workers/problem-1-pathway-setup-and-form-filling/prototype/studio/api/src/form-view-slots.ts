// B170d-1 (breaker round 1 Major 2; review round 2 Important 6 and 7): how many "View form" pages draw at once. Each
// drawing is an engine process of about 300 MB for about 2 s. At most VIEW_RUNNING draw at once across the server; up to
// VIEW_WAITING more wait their turn; any more are refused with why (ViewBusy, a 503 in api/src/form-view.ts), never queued
// without end. A slot passes straight to the next one waiting, so the count never goes over. A request that goes away
// while it waits leaves the line and never holds a slot. withViewSlot gives the slot back whatever the work does (returns,
// throws, is aborted). No import but the language's own, so tests/check_b170d1_view_form_browser.ts runs it directly.
export const VIEW_RUNNING = 2, VIEW_WAITING = 6;

export class ViewBusy extends Error {}

let running = 0;
const line: { go: () => void; signal: AbortSignal }[] = [];

async function slot(signal: AbortSignal): Promise<() => void> {
  if (signal.aborted) throw new Error("cancelled");
  if (running < VIEW_RUNNING) running++;
  else {
    if (line.length >= VIEW_WAITING) throw new ViewBusy(`View form is busy: ${VIEW_RUNNING} pages are being drawn and ${line.length} wait their turn. Try again in a moment.`);
    await new Promise<void>((go, stop) => {
      const me = { go, signal };
      line.push(me);
      signal.addEventListener("abort", () => { const i = line.indexOf(me); if (i >= 0) { line.splice(i, 1); stop(new Error("cancelled")); } }, { once: true });
    });
  }
  let freed = false;
  return () => { if (freed) return; freed = true; const next = line.shift(); if (next) next.go(); else running--; };
}

/** Runs `work` in a drawing slot, waiting for one if need be; the slot is given back however `work` ends. */
export async function withViewSlot<T>(signal: AbortSignal, work: () => Promise<T>): Promise<T> {
  const free = await slot(signal);
  try { return await work(); } finally { free(); }
}

/** For checks: the slots in use and the requests waiting. */
export const viewSlots = () => ({ running, waiting: line.length });
