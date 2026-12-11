// GJW-2: run one acceptance pack as a step of a golden-journey pack (run-gj.mjs), under the recorder (record.ts).
// Most packs end through acceptance/lib/m3.ts main(), which only sets process.exitCode and lets the event loop drain;
// under record.ts the loop never drains (its step-board browser stays open), so the step would hang to its time limit.
// This file imports the pack with its own arguments (argv[2] port, argv[3] database, as its run line gives them) and,
// once its top-level await has finished, leaves with the exit code the pack set (record.ts finishes the recording
// first). A pack that sets none (it ends by calling process.exit itself, as C7.2 does) is left to do so.
//   tsx --tsconfig studio/api/tsconfig.json --import studio/tests/journeys/record.ts studio/tests/journeys/golden/pack-run.ts \
//     studio/acceptance/C7.6.test.ts 4911 xr_studio_gj11
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const [file, ...rest] = process.argv.slice(2);
if (!file || !/acceptance\/C\d+\.\d+(?:-[a-z0-9]+)*\.test\.ts$/.test(file)) { console.error("pack-run: usage: pack-run.ts <studio/acceptance/C<n.n>[-part].test.ts> <port> <database>"); process.exit(2); }
process.argv = [process.argv[0], resolve(file), ...rest];
await import(pathToFileURL(resolve(file)).href);
if (process.exitCode !== undefined) process.exit(process.exitCode);
