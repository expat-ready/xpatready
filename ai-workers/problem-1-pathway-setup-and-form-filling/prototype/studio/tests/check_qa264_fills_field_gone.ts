// QA-264 (MINOR-BATCH-C1; C4.9 · EXPERIENCE: one clear state): a change of who fills, approved on a new field that was
// withdrawn before the release, is never marked RELEASED by it: it ends WITHDRAWN with a note in words; a change whose
// field is there is released as before (api/src/who-fills.ts releaseFills). A stand-in for the transaction's three tables;
// no server, no database (US$0).
//   tsx studio/tests/check_qa264_fills_field_gone.ts
import { FIELD_GONE, releaseFills } from "../api/src/who-fills.ts";

let fails = 0;
const ok = (l: string, c: boolean, info?: unknown) => { if (!c) fails++; console.log(`${c ? "PASS" : "FAIL"}  ${l}${c ? "" : "  " + JSON.stringify(info ?? "").slice(0, 300)}`); };
type Change = { id: string; kind: string; key: string; label: string; action: string; status: string; releasedIn?: number; decisionNote?: string };
const changes: Change[] = [
  { id: "gone", kind: "placement_fills", key: "person.withdrawn_new", label: "Change who fills: Withdrawn new field", action: "SET_FILLS", status: "APPROVED" },
  { id: "kept", kind: "placement_fills", key: "person.family_name", label: "Change who fills: Family name", action: "SET_FILLS", status: "APPROVED" },
];
const fields = new Set(["person.family_name"]);
const tx = {
  libraryChange: {
    findMany: async ({ where }: { where: { status: string; kind: string } }) => changes.filter((c) => c.status === where.status && c.kind === where.kind),
    update: async ({ where, data }: { where: { id: string }; data: Partial<Change> }) => Object.assign(changes.find((c) => c.id === where.id)!, data),
  },
  canonicalField: { count: async ({ where }: { where: { canonicalFieldKey: string } }) => (fields.has(where.canonicalFieldKey) ? 1 : 0) },
  sectionQuestion: { count: async () => 0 }, // the release published every placement draft
} as never;

const out = await releaseFills(tx, "w", 7);
const gone = changes.find((c) => c.id === "gone")!, kept = changes.find((c) => c.id === "kept")!;
ok("QA-264: the change on the withdrawn field is not RELEASED by the release", gone.status !== "RELEASED" && gone.releasedIn === undefined, gone);
ok("QA-264: it ends WITHDRAWN, with its note in words", gone.status === "WITHDRAWN" && gone.decisionNote === FIELD_GONE && /withdrawn before the release/.test(FIELD_GONE), gone);
ok("QA-264: the release's list does not name it", !out.some((x) => x.key === gone.key), out);
ok("QA-264 control: the change whose field is there is released in this pack and listed", kept.status === "RELEASED" && kept.releasedIn === 7 && out.some((x) => x.key === kept.key), { kept, out });
console.log(fails ? `${fails} failed` : "all passed");
process.exit(fails ? 1 : 0);
