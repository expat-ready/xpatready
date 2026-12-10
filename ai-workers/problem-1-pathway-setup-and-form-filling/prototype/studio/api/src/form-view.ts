// B170d-1 (AG-7-109, P-955 "View form first"; P-466; P-464..P-476; design/xfa-reuse-analysis-2026-11-11.md §4.1 row d,
// §4.2): "View form", one page of a form copy drawn by our XFA engine, read-only.
//   GET /api/runtime/form-copies/:id/view?page=N → { status: "page", page, pages, html }
//                                               | { status: "no_page", page, pages }
//                                               | { status: "not_available", code, reason }   (the engine's reason: never blank)
//   GET /api/runtime/form-view → { on: true }, or { on: false, reason } while the switch is off or the engine is not built here: the screen asks once per page load whether to
//   offer "View form" at all (as the Demo menu asks /api/demo/status), so with the switch off nothing new is shown.
// The copy is read through CaseForms.file: the same access check and the same file as Download (the validated copy when it
// is the current one). Only engine/xfa/index.ts reaches the engine (§4.2 (2)); with its viewForm switch off this route
// answers 404 "View form is off" and the screen shows no "View form" (today's behaviour). The page is static HTML with its
// own policy (default-src 'none', no script); the screen puts it in a frame that runs no script (sandbox=""). It is sent
// as JSON text, so the browser never navigates to it. Read-only: nothing is written, the copy is never changed. US$0.
import { Controller, Get, Headers, HttpException, HttpStatus, Inject, Param, Query, Res } from "@nestjs/common";
import type { Response } from "express";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { z } from "zod";
import { problemFromZod } from "../../contracts/programs.ts";
import { join } from "node:path";
import { viewXfaPage, xfaEngineReady, xfaOn, type XfaPage } from "../../engine/xfa/index.ts";
import { actorOf, CaseRead, fail } from "./core.ts";
import { withViewSlot, ViewBusy } from "./form-view-slots.ts";
import { CaseForms } from "./fill-case.ts";

type H = string | undefined;
/** The highest page number asked for (the engine's own limit is far above any form's page count). */
const MAX_PAGE = 999;

const PAGE_WORDS = `"page" must be a whole number from 1 to ${MAX_PAGE}.`;
/** CS-V1 (STANDARDS §6, CI part 3 on 43e459579e): the query through a zod schema, as every case-side input. Only "page",
 *  given once (a value given twice is a list, so not text), a whole number from 1; anything else is refused with why. */
const ViewPageQuery = z.strictObject(
  { page: z.string({ message: PAGE_WORDS }).regex(/^[1-9]\d{0,2}$/, PAGE_WORDS).optional() },
  { error: (i: { code: string; keys?: string[] }) => (i.code === "unrecognized_keys" ? `Unknown query field: ${(i.keys ?? []).join(", ")}. Only "page" is read.` : "Give the page as a query.") },
);

@CaseRead()
@Controller("api/runtime")
export class FormViewController {
  constructor(@Inject(CaseForms) private readonly f: CaseForms) {}
  // CI part 2 on 43e459579e: this question is asked on every case page, so "off" is an answer (200), never a 404 that
  // every page would log as a failed load (check_runtime_r1c counts it as a page error). The page route stays 404 when off.
  @Get("form-view") on(): { on: boolean; reason?: string } {
    if (!xfaOn("viewForm")) return { on: false, reason: "View form is off." };
    // Fresh review Important 1: no engine built on this server (xfaEngineReady, in the adapter) → offered nowhere, as when off.
    if (!xfaEngineReady()) return { on: false, reason: "View form is off: the form engine is not built on this server." };
    return { on: true };
  }
  @Get("form-copies/:id/view") async view(@Headers("x-actor") a: H, @Param("id") id: string, @Query() q: unknown, @Res({ passthrough: true }) res: Response): Promise<XfaPage> {
    if (!xfaOn("viewForm")) fail("View form is off.", HttpStatus.NOT_FOUND);
    if (!xfaEngineReady()) fail("View form is off: the form engine is not built on this server.", HttpStatus.NOT_FOUND);
    const one = ViewPageQuery.safeParse(q ?? {});
    if (!one.success) throw new HttpException(problemFromZod(one.error), HttpStatus.BAD_REQUEST);
    const page = Number(one.data.page ?? "1");
    // Review round 2 nit 10: listen for the request going away before the first wait, so a request that leaves while its
    // copy is read never takes a slot.
    const gone = new AbortController();
    res.on("close", () => { if (!res.writableFinished) gone.abort(); });
    const cancelled: XfaPage = { status: "not_available", code: "ABORTED", reason: "the request was cancelled" };
    const { bytes } = await this.f.file(actorOf(a), id, {});
    if (gone.signal.aborted) return cancelled;
    try {
      // Review round 2 Important 6: the folder is made inside the work the slot wraps, so the slot comes back on every path.
      return await withViewSlot(gone.signal, async () => {
        const dir = mkdtempSync(join(tmpdir(), "xr-view-"));
        try {
          const file = join(dir, "copy.pdf");
          writeFileSync(file, bytes);
          return await viewXfaPage(file, page, { signal: gone.signal });
        } finally { rmSync(dir, { recursive: true, force: true }); }
      });
    } catch (e) {
      if (e instanceof ViewBusy) fail(e.message, HttpStatus.SERVICE_UNAVAILABLE);
      if (gone.signal.aborted) return cancelled;
      throw e;
    }
  }
}
