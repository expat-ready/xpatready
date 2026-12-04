// FO-5p routes (AG-12-89): preview a retainer or consultation agreement template with a real record, and "Send me a
// test". Both need the Prepare key (agent/retainer:draft: the person who prepares agreements previews them); the service
// checks the record by the retainers' own visibility (else 404). The preview answers JSON: the marked .docx as base64
// beside its gaps, so the download and the list of what is missing arrive together; nothing is stored, so there is no
// link to sign (the files route serves stored files only). Never cached.
import { Body, Controller, HttpCode, Inject, Param, Post, Req, Res } from "@nestjs/common";
import type { Response } from "express";
import { PermissionKeys, staffOf, type StaffContext } from "../../../platform/identity/keys.ts";
import { RetainerPreview } from "./service.ts";

type R = { platform?: StaffContext };
type B = Record<string, unknown>;

@Controller("api/front-office")
export class RetainerPreviewController {
  constructor(@Inject(RetainerPreview) private readonly svc: RetainerPreview) {}

  @Post("retainer-templates/:id/preview") @HttpCode(200) @PermissionKeys("agent/retainer:draft")
  async preview(@Req() r: R, @Param("id") id: string, @Body() b: B, @Res({ passthrough: true }) res: Response) {
    const p = await this.svc.preview(staffOf(r), id, b ?? {});
    res.setHeader("Cache-Control", "no-store");
    return { filename: p.filename, contentType: p.contentType, file: Buffer.from(p.bytes).toString("base64"), mark: p.mark, record: p.record, template: p.template, language: p.language, gaps: p.gaps, stored: false };
  }

  @Post("retainer-templates/:id/preview/test-email") @HttpCode(200) @PermissionKeys("agent/retainer:draft")
  sendTest(@Req() r: R, @Param("id") id: string, @Body() b: B) { return this.svc.sendTest(staffOf(r), id, b ?? {}); }
}
