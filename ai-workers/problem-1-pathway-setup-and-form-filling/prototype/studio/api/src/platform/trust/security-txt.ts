// PL-5 (R1.80; RFC 9116): GET /.well-known/security.txt, open to anyone (no session, no firm, no database). Contact is the
// support inbox (trimmed; the Sample address while SUPPORT_INBOX is unset or blank, and the file then says so); Policy is the public security overview page; Expires is
// 180 days ahead of the request, so it is always under a year (RFC 9116 §2.5.5). The web app's catch-all leaves
// /.well-known/ to the API (platform/http/web-static.ts). Test: tests/check_pl5_trust_extras.ts.
import { Controller, Get, Header } from "@nestjs/common";
import { OpenRead } from "../../core.ts";
import { SUPPORT_INBOX_SAMPLE } from "../support/support.ts";
import { publicOrigin } from "../identity/session/links.ts";
import { securityContact, securityTxt } from "./subprocessors.ts";

const originOrNull = (): string | null => { try { return publicOrigin(); } catch { return null; } };

@Controller(".well-known")
export class SecurityTxtController {
  @OpenRead("RFC 9116: the security contact is open to anyone, with no person or session") @Get("security.txt") @Header("Content-Type", "text/plain; charset=utf-8") @Header("Cache-Control", "public, max-age=3600") get(): string { const c = securityContact(process.env.SUPPORT_INBOX, SUPPORT_INBOX_SAMPLE); return securityTxt(new Date(), c.contact, originOrNull(), c.sample); }
}
