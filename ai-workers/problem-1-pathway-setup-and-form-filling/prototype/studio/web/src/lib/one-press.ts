// QA-281: "one download per press" held in React state lets a double click through (the second click lands before the
// state applies: two GET …/file, two downloads). A flag set synchronously, before the first await, holds it. Pure: the
// page keeps one per button in a ref (web/src/pages/preview.tsx). Test: tests/check_qa281_one_press.ts.

/** Runs `work` unless a run of it is still going; true when this press started it. */
export function onePress(): (work: () => Promise<void>) => Promise<boolean> {
  let running = false;
  return async (work) => {
    if (running) return false;
    running = true;
    try { await work(); return true; } finally { running = false; }
  };
}
