// IR-2d review I1: the finished story's fee receipt pages (api/src/finished-story.ts feeReceiptPages) are uploaded after the
// submission is recorded, so a refused page is collected with its filing's label and its words, never thrown: the record
// stage stays partial and names the page not stored, as the submission screen says "Recorded, but a fee receipt page was
// not stored". A fake upload route here, no server, no database. US$0.
//   tsx --tsconfig studio/api/tsconfig.json studio/tests/check_ir2d_receipt_refusal.ts
import { feeReceiptPages, storySample } from "../api/src/finished-story.ts";

let pass = 0, fail = 0;
const ok = (name: string, c: boolean, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 300)}` : ""}`); };
const s = storySample();
const sent: { path: string; name: string; bytes: number }[] = [];
const routes = (refuse: string | null) => ({
  upload: async (_actor: string, path: string, file: Buffer, name: string) => {
    sent.push({ path, name, bytes: file.length });
    return path.includes(`/filings/${refuse}/`) ? { status: 503, body: { detail: "The server is busy: try again in a minute." } } : { status: 200, body: {} };
  },
});
const filings = [{ id: "f-1", label: "Visitor visa: Client A" }, { id: "f-2", label: "Visitor visa: Partner" }, { id: "f-3", label: "Visitor visa: Child" }];

const all = await feeReceiptPages(routes(null), "user-O", filings, s);
ok("IR-2d pass: every recorded filing gets the Transaction Approved page, by the fee receipt door, with the sample file's name",
  all.stored === 3 && !all.missed.length && sent.every((x) => /\/runtime\/filings\/f-\d\/record\/fee-receipt$/.test(x.path) && x.name === s.fee_receipt_page.file_name && x.bytes > 0), { all, sent });
sent.length = 0;
let threw: unknown = null;
const one = await feeReceiptPages(routes("f-2"), "user-O", filings, s).catch((e: unknown) => { threw = e; return null; });
ok("IR-2d fail (I1): a refused page never throws (the record is already saved)", threw === null, String(threw));
ok("IR-2d fail (I1): the others are still stored and the refused one is named with its filing and the route's words",
  one?.stored === 2 && one.missed.length === 1 && one.missed[0].startsWith("Visitor visa: Partner: ") && one.missed[0].includes("busy") && sent.length === 3, one);

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
