// IR-2a (Lead 44 on #5580; second track, investor-ready audit #5503 §2 finding 3): one "Sample data" ribbon per page in
// place of a "(Sample)" suffix the screens add to each value (AGENTS rule 4, P-170: values stay Sample and are labelled).
// Mounted once at the root (main.tsx), so every firm, client and configuration page shows it exactly once. Names held in
// the sample files still carry their own "(Sample)" until IR-2b renames them.
/** The ribbon's words after its "Sample data" label, read by tests/check_ir2a_sample_ribbon_browser.ts. */
export const SAMPLE_RIBBON = "Every person, firm, amount and date here is made up. Nothing is a real application.";

export function SampleRibbon() {
  return (
    <div role="note" aria-label="Sample data" data-sample-ribbon className="border-b border-warn/40 bg-warn/15 px-4 py-1 text-center text-xs text-text-warn print:hidden">
      <strong className="font-semibold">Sample data</strong>
      <span> · {SAMPLE_RIBBON}</span>
    </div>
  );
}
