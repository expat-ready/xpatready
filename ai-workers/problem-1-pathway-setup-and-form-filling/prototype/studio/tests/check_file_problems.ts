// FILE-PROBLEMS (QA-893 follow-up; R1.66, virus scan; Lead 43, 7 Dec): every path that refuses a file for its scan
// says the scan gate's own problem type, and the preview link says the gate's state of the file. A pass and a fail each:
//   FP1 an S3 download link (S3FileLinks.open) to an upload still being checked answers 409 with the gate's type
//       `…/problems/file-still-checking`; one to a held upload 410 with `…/problems/file-removed-unsafe`; a CLEAN one a URL
//   FP2 the gate's own refusals (FileStillChecking, FileRemovedUnsafe) carry the same two types, so both paths agree
//   FP3 the preview link (POST /runtime/documents/:id/preview-link) of a file being checked answers 409 with the gate's
//       type; once the scan job marks it CLEAN the link answers scan "CLEAN" (was always "NOT_SCANNED")
//   FP4 a file the scan never saw (stored before SCAN-MULTIPART: no plat_file row) still answers "NOT_SCANNED", never a
//       CLEAN the gate did not say; a held file (the EICAR test string) answers 410 with the gate's held type
// Synthetic Sample documents only; the local stand-in scanner (EICAR = infected). No model call, US$0, live AI off.
//   zsh studio/tools/isolated.sh fileprob 4471 start PLATFORM_IDENTITY=local && tsx studio/tests/check_file_problems.ts 4471 xr_studio_fileprob
import "reflect-metadata";
import { execFileSync } from "node:child_process";
import { join } from "node:path";
import { EICAR } from "../ports/scan.ts";
import { textPdf, upload } from "../acceptance/lib/fixtures.ts";
import { FAMILY, OFFICER, call, main, ok, openCase, sql, untilClean } from "../acceptance/lib/m3.ts";
import { S3FileLinks } from "../api/src/platform/files/s3-files.ts";
import { FileRemovedUnsafe, FileStillChecking } from "../api/src/platform/files/scan/gate.ts";

const PORT = Number(process.argv[2] ?? 4471), DB = process.argv[3] ?? "xr_studio_fileprob";
const STUDIO = join(import.meta.dirname, "..");
const CHECKING = "https://expatready.local/problems/file-still-checking", HELD = "https://expatready.local/problems/file-removed-unsafe";
const typeOf = (x: unknown) => (x as { type?: unknown } | null)?.type;

await main("FILE-PROBLEMS", "the scan gate's problem types on every path, and the preview link's scan state from the gate (US$0)", async () => {
  // ------------------------------------------------------------------ FP1, FP2: in process, no server
  const secret = { reveal: () => "file-problems-check-link-key-0123456789abcdef" } as never;
  const s3 = { exists: async () => true, signedGetUrl: async () => "https://bucket.example/signed" } as never;
  const states: Record<string, "SCANNING" | "SCAN_PENDING" | "CLEAN" | "QUARANTINED"> = { "a/checking.pdf": "SCANNING", "a/pending.pdf": "SCAN_PENDING", "a/held.pdf": "QUARANTINED", "a/clean.pdf": "CLEAN" };
  const links = new S3FileLinks(s3, secret, () => Date.now(), { scanState: async (_f, k) => states[k] ?? null });
  const firm = "00000000-0000-4000-8000-0000000000a1", person = "00000000-0000-4000-8000-0000000000b2";
  const open = (k: string) => links.open(links.sign(firm, person, k).token, firm, person);
  const [o1, o1p, o1q, o1c] = [await open("a/checking.pdf"), await open("a/pending.pdf"), await open("a/held.pdf"), await open("a/clean.pdf")];
  ok("FILE-PROBLEMS FP1 pass: an S3 link to an upload still being checked answers 409 with the gate's type file-still-checking, no URL", o1.status === 409 && typeOf(o1) === CHECKING && !("url" in o1), o1);
  ok("FILE-PROBLEMS FP1 pass: SCAN_PENDING (the scanner errored) answers the same 409 type", o1p.status === 409 && typeOf(o1p) === CHECKING, o1p);
  ok("FILE-PROBLEMS FP1 pass: an S3 link to a held upload answers 410 with the gate's type file-removed-unsafe, no URL", o1q.status === 410 && typeOf(o1q) === HELD && !("url" in o1q), o1q);
  ok("FILE-PROBLEMS FP1 fail: an S3 link to a CLEAN upload opens (a URL) and carries no problem type", o1c.status === 200 && "url" in o1c && typeOf(o1c) === undefined, o1c);
  const g1 = new FileStillChecking().getResponse(), g2 = new FileRemovedUnsafe().getResponse();
  ok("FILE-PROBLEMS FP2 pass: the gate's 409 and the S3 link's 409 say the same type and title", typeOf(g1) === typeOf(o1) && (g1 as { title?: string }).title === (o1 as { title?: string }).title, [g1, o1]);
  ok("FILE-PROBLEMS FP2 pass: the gate's 410 and the S3 link's 410 say the same type and title", typeOf(g2) === typeOf(o1q) && (g2 as { title?: string }).title === (o1q as { title?: string }).title, [g2, o1q]);
  ok("FILE-PROBLEMS FP2 fail: the two types differ (a still-checking file is never read as held)", typeOf(g1) !== typeOf(g2));

  // ------------------------------------------------------------------ FP3, FP4: on the isolated copy (the API)
  const vvOf = () => sql("select id from combination where combination_key='vv.single'") || null;
  if (!vvOf()) for (const f of ["tests/runtime/setup_visitor_visa.ts", "acceptance/lib/setup_vv_m3.ts"])
    try { execFileSync(join(STUDIO, "node_modules", ".bin", "tsx"), ["--tsconfig", join(STUDIO, "api", "tsconfig.json"), join(STUDIO, f), String(PORT), DB], { stdio: ["ignore", "ignore", "inherit"], timeout: 900_000 }); }
    catch { /* the setups exit 1 on their own known gaps; what this check needs is asked below */ }
  ok("FILE-PROBLEMS setup: the Visitor visa is released on this copy", !!vvOf());
  const c = await openCase(vvOf()!, FAMILY);
  // The scanned path is the platform's upload rail (tus, door STAFF; CS-D1u), behind the local staff sign-in.
  const email = sql(`select email from platform_staff where actor_id = '${OFFICER}' limit 1`);
  const signed = await fetch(`http://127.0.0.1:${PORT}/api/platform/session/local`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ firmKey: "sample-firm", email, secondStep: true }) });
  const token = ((await signed.json().catch(() => ({}))) as { token?: string }).token ?? "";
  ok("FILE-PROBLEMS setup: the case officer signs in to the upload rail (the copy runs PLATFORM_IDENTITY=local)", !!token, signed.status);
  const UPLOADS = `http://127.0.0.1:${PORT}/api/platform/files/uploads`;
  const b64 = (x: string) => Buffer.from(x).toString("base64");
  const tus = (method: string, url: string, headers: Record<string, string>, body?: Buffer) =>
    fetch(url, { method, headers: { authorization: `Bearer ${token}`, "tus-resumable": "1.0.0", ...headers }, ...(body ? { body: new Uint8Array(body) } : {}) });
  /** One file through the rail (create, then one PATCH), answering the case document it became. */
  const put = async (file: Buffer, name: string, documentType: string) => {
    const meta = { door: "STAFF", caseId: c.id, subjectId: c.caseSubject, documentType, filename: name, filetype: "application/pdf" };
    const created = await tus("POST", UPLOADS, { "upload-length": String(file.length), "upload-metadata": Object.entries(meta).map(([k, v]) => `${k} ${b64(v)}`).join(",") });
    const id = (created.headers.get("location") ?? "").split("/").pop() ?? "";
    const done = created.status === 201 ? await tus("PATCH", `${UPLOADS}/${id}`, { "upload-offset": "0", "content-type": "application/offset+octet-stream" }, file) : null;
    const doc = sql(`select id from case_document where file_name = '${name}' order by uploaded_at desc limit 1`);
    ok(`FILE-PROBLEMS setup: ${name} goes up on the upload rail (201, 204) and is a case document`, created.status === 201 && done?.status === 204 && !!doc, { create: created.status, patch: done?.status, text: await done?.text() });
    return doc ?? "";   // none: the setup line above failed, and every step on this file fails with it
  };
  const link = (doc: string) => call("POST", `/runtime/documents/${doc}/preview-link`, {}, OFFICER);
  const run = Date.now().toString(36);

  const d1 = await put(Buffer.from(textPdf(["SYNTHETIC SPECIMEN - FILE-PROBLEMS clean file", run])), `fp-clean-${run}.pdf`, "letter_of_invitation");
  const r1 = await link(d1), state1 = sql(`select f.scan_state from plat_file f join case_document d on d.storage_key = f.key where d.id = '${d1}'`);
  // The scan job sweeps every minute: a file already CLEAN by now cannot show the 409 (said, not failed), as j_66 W1.
  ok("FILE-PROBLEMS FP3 pass: the preview link of a file being checked answers 409 with the gate's type file-still-checking", (r1.status === 409 && typeOf(r1.body) === CHECKING) || (state1 === "CLEAN" && r1.status === 200), { state1, status: r1.status, body: r1.body });
  ok("FILE-PROBLEMS FP3 pass: the scan job marks the file CLEAN", (await untilClean(d1, 150_000)) === "CLEAN");
  const r1c = await link(d1);
  ok("FILE-PROBLEMS FP3 pass: once CLEAN, the preview link answers 200 with scan \"CLEAN\" (the gate's state, not NOT_SCANNED)", r1c.status === 200 && r1c.body?.scan === "CLEAN", { status: r1c.status, scan: r1c.body?.scan });

  const staff = await upload(PORT, `/runtime/cases/${c.id}/documents`, Buffer.from(textPdf(["SYNTHETIC SPECIMEN - FILE-PROBLEMS staff-stored file", run])), `fp-staff-${run}.pdf`, OFFICER, { subjectId: c.caseSubject, documentType: "letter_of_invitation" });
  const d2 = staff.body?.document?.id as string;
  // SCAN-MULTIPART: the multipart route now writes the file's scan record, so the record is taken away here, to stand for
  // a file stored before that change (or moved by the move tool): those have none until SCAN-BACKFILL.
  sql(`delete from plat_file f using case_document d where d.storage_key = f.key and d.firm_id = f.firm_id and d.id = '${d2}'`);
  ok("FILE-PROBLEMS setup: a file stored before SCAN-MULTIPART is on the case, with no scan record (its plat_file row taken away)", staff.status === 201 && !!d2 && !sql(`select f.scan_state from plat_file f join case_document d on d.storage_key = f.key where d.id = '${d2}'`), staff.status);
  const r2 = await link(d2);
  ok("FILE-PROBLEMS FP4 fail: a file the scan never saw answers scan \"NOT_SCANNED\", never a CLEAN the gate did not say", r2.status === 200 && r2.body?.scan === "NOT_SCANNED", { status: r2.status, scan: r2.body?.scan });

  const eicar = Buffer.concat([Buffer.from(textPdf(["SYNTHETIC SPECIMEN - FILE-PROBLEMS infected test file", run])), Buffer.from(`\n%${EICAR}\n`)]);
  const d3 = await put(eicar, `fp-held-${run}.pdf`, "letter_of_invitation");
  ok("FILE-PROBLEMS setup: the scan job holds the EICAR test file (QUARANTINED)", (await untilClean(d3, 150_000)) === "QUARANTINED");
  const r3 = await link(d3);
  ok("FILE-PROBLEMS FP4 pass: the preview link of a held file answers 410 with the gate's type file-removed-unsafe", r3.status === 410 && typeOf(r3.body) === HELD, { status: r3.status, body: r3.body });
});
