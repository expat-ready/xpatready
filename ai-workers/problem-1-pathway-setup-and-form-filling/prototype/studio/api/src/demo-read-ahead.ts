// RESET-SIX-TIMING (Lead 5's row, 17 Dec): a sample load reads each official form's fields ahead, a few at a time, and
// once per file. Loading the six read 19 forms 36 times, one after another (tools/read_form.py, ~0.1 s each), which held
// POST /api/demo/reset-to-six near the checks' 30 s limit under CI load. Only a file whose inventory is already in
// p1/inventory is read ahead: there read_form.py re-derives the inventory and compares it, writing nothing, so its answer
// is fixed by the file and the inventory, and reading it early or sharing it changes no row, file or word. A file with no
// inventory yet (a checklist, a new form) is never read ahead: it is read when the load reaches it, as before. Sources.read
// takes the answer when one was read ahead for that file during the load; any other read runs the reader itself.
import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import { availableParallelism } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { PROTOTYPE, PY, ROOT, STUDIO } from "./core.ts";

const run = promisify(execFile);
export const INVENTORY_DIR = join(PROTOTYPE, "p1", "inventory");
/** The reader's own inventory name for an official file (read_form.py: fname.replace(".pdf", "") + ".inventory.json"). */
export const inventoryOf = (officialFile: string) => join(INVENTORY_DIR, `${officialFile.replace(".pdf", "")}.inventory.json`);
/** The reader's arguments for an official file: the same call Sources.read makes. */
export const readFormArgs = (officialFile: string) => ["-I", join(STUDIO, "tools", "read_form.py"), officialFile];

const ahead = new Map<string, Promise<{ stdout: string }>>();
let loads = 0;

/** Which of these files are read ahead: official PDFs with an inventory already there, each once. */
export const readableAhead = (files: readonly string[]) => [...new Set(files)].filter((f) => /\.pdf$/i.test(f) && existsSync(inventoryOf(f)));

/** Starts reading these official files ahead, at most `width` at a time (one core is left for the server and the
 *  database). Returns the end of the load's claim: call it when the load ends, so no answer outlives the load. */
export function readFormsAhead(files: readonly string[], width = Math.max(1, Math.min(4, availableParallelism() - 1))): () => void {
  loads++;
  const todo = readableAhead(files).filter((f) => !ahead.has(f));
  const gates: (() => void)[] = [];
  let running = 0, ended = false;
  const slot = () => (running < width ? (running++, Promise.resolve()) : new Promise<void>((r) => gates.push(() => { running++; r(); })));
  const free = () => { running--; gates.shift()?.(); };
  for (const f of todo) {
    // Review r1 Nit 2: a turn that comes after the load ended starts no reader; its read is then the reader's own (readForm).
    const p = slot().then(() => { if (ended) throw new Error("the load ended before this read ahead started"); return run(PY, readFormArgs(f), { cwd: ROOT, timeout: 120_000 }); }).finally(free);
    p.catch(() => undefined); // a failed read ahead is never the answer: Sources.read then runs the reader itself
    ahead.set(f, p);
  }
  return () => { if (ended) return; ended = true; if (--loads === 0) ahead.clear(); };
}

/** The answer read ahead for this official file during a load, or the reader's own run when there is none (or the read
 *  ahead failed: the reader is then run again, as Sources.read always did). */
export async function readForm(officialFile: string): Promise<{ stdout: string }> {
  const p = ahead.get(officialFile);
  if (p) { try { return await p; } catch { /* read again below */ } }
  return run(PY, readFormArgs(officialFile), { cwd: ROOT, timeout: 120_000 });
}

/** For the check (tests/check_reset_six_timing.ts): the files read ahead right now. */
export const readAheadFiles = () => [...ahead.keys()];
