// B170d-1 (AG-7-109, P-955 "View form first"; P-466; P-464..P-476; design/xfa-reuse-analysis-2026-11-11.md §4.1 row d,
// §4.2): "View form", one page of a form copy drawn by our XFA engine, read-only.
//   GET /api/runtime/form-copies/:id/view?page=N → { status: "page", page, pages, html }
//                                               | { status: "no_page", page, pages }
//                                               | { status: "not_available", code, reason }   (the engine's reason: never blank)
//   GET /api/runtime/form-view → { on: true }, or 404 while the switch is off: the screen asks once per page load whether to
//   offer "View form" at all (as the Demo menu asks /api/demo/status), so with the switch off nothing new is shown.
// The copy is read through CaseForms.file: the same access check and the same file as Download (the validated copy when it
// is the current one). Only engine/xfa/index.ts reaches the engine (§4.2 (2)); with its viewForm switch off this route
// answers 404 "View form is off" and the screen shows no "View form" (today's behaviour). The page is static HTML with its
// own policy (default-src 'none', no script); the screen puts it in a frame that runs no script (sandbox=""). It is sent
// as JSON text, so the browser never navigates to it. Read-only: nothing is written, the copy is never changed. US$0.
import { Controller, Get, Headers, HttpStatus, Inject, Param, Query, Res } from "@nestjs/common";
import type { Response } from "express";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { viewXfaPage, xfaOn, type XfaPage } from "../../engine/xfa/index.ts";
import { actorOf, CaseRead, fail } from "./core.ts";
import { CaseForms } from "./fill-case.ts";

type H = string | undefined;
/** Break Major 2: each drawing is an engine process of about 300 MB for about 2 s. At most VIEW_RUNNING draw at once
 *  across the server; up to VIEW_WAITING more wait their turn; any more are refused with why (503), never queued without
 *  end. A slot passes straight to the next one waiting, so the count never goes over. A request that goes away while it
 *  waits leaves the line; while it draws, its engine process is stopped (viewXfaPage's signal). */
export const VIEW_RUNNING = 2, VIEW_WAITING = 6;
let running = 0;
const line: { go: () => void; signal: AbortSignal }[] = [];
async function slot(signal: AbortSignal): Promise<() => void> {
  if (running < VIEW_RUNNING) running++;
  else {
    if (line.length >= VIEW_WAITING) fail(`View form is busy: ${VIEW_RUNNING} pages are being drawn and ${line.length} wait their turn. Try again in a moment.`, HttpStatus.SERVICE_UNAVAILABLE);
    await new Promise<void>((go, stop) => {
      const me = { go, signal };
      line.push(me);
      signal.addEventListener("abort", () => { const i = line.indexOf(me); if (i >= 0) { line.splice(i, 1); stop(new Error("cancelled")); } }, { once: true });
    });
  }
  let freed = false;
  return () => { if (freed) return; freed = true; const next = line.shift(); if (next) next.go(); else running--; };
}

/** The highest page number asked for (the engine's own limit is far above any form's page count). */
const MAX_PAGE = 999;

/** The page number from the query: a whole number from 1, given once; anything else is refused with why. */
export function pageNumber(q: unknown): number {
  const v = (q ?? {}) as Record<string, unknown>;
  const extra = Object.keys(v).filter((k) => k !== "page");
  if (extra.length) fail(`Unknown query field: ${extra.join(", ")}. Only "page" is read.`);
  const raw = v.page ?? "1";
  if (typeof raw !== "string" || !/^[1-9]\d{0,2}$/.test(raw) || Number(raw) > MAX_PAGE) fail(`"page" must be a whole number from 1 to ${MAX_PAGE}.`);
  return Number(raw);
}

@CaseRead()
@Controller("api/runtime")
export class FormViewController {
  constructor(@Inject(CaseForms) private readonly f: CaseForms) {}
  @Get("form-view") on(): { on: true } {
    if (!xfaOn("viewForm")) fail("View form is off.", HttpStatus.NOT_FOUND);
    return { on: true };
  }
  @Get("form-copies/:id/view") async view(@Headers("x-actor") a: H, @Param("id") id: string, @Query() q: unknown, @Res({ passthrough: true }) res: Response): Promise<XfaPage> {
    if (!xfaOn("viewForm")) fail("View form is off.", HttpStatus.NOT_FOUND);
    const page = pageNumber(q);
    const { bytes } = await this.f.file(actorOf(a), id, {});
    const gone = new AbortController();
    res.on("close", () => { if (!res.writableFinished) gone.abort(); });
    let free: () => void;
    try { free = await slot(gone.signal); } catch (e) { if (gone.signal.aborted) return { status: "not_available", code: "ABORTED", reason: "the request was cancelled" }; throw e; }
    const dir = mkdtempSync(join(tmpdir(), "xr-view-"));
    try {
      const file = join(dir, "copy.pdf");
      writeFileSync(file, bytes);
      return await viewXfaPage(file, page, { signal: gone.signal });
    } finally { free(); rmSync(dir, { recursive: true, force: true }); }
  }
}
