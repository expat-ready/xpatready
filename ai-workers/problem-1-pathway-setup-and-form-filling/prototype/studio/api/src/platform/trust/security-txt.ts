// PL-5 (R1.80; RFC 9116): GET /.well-known/security.txt, open to anyone (no session, no firm, no database). Contact is the
// support inbox (a Sample address while SUPPORT_INBOX is unset); Policy is the public security overview page; Expires is
// 180 days ahead of the request, so it is always under a year (RFC 9116 §2.5.5). The web app's catch-all leaves
// /.well-known/ to the API (platform/http/web-static.ts). Test: tests/check_pl5_trust_extras.ts.
import { Controller, Get, Header } from "@nestjs/common";
import { OpenRead } from "../../core.ts";
import { SUPPORT_INBOX } from "../support/support.ts";
import { publicOrigin } from "../identity/session/links.ts";
import { SECURITY } from "./subprocessors.ts";

const DAY_MS = 86_400_000;

/** The file's text for a given moment (pure, so the check reads it without a server too). */
export function securityTxt(now: Date, contact: string, origin: string | null): string {
  const expires = new Date(now.getTime() + SECURITY.expiresDays * DAY_MS);
  expires.setUTCMilliseconds(0);
  const lines = [
    "# ExpatReady security contact. Report a suspected vulnerability here; please do not test against firms' data.",
    `# ${SECURITY.counsel}`,
    `Contact: mailto:${contact}`,
    `Expires: ${expires.toISOString().replace(".000Z", "Z")}`,
    "Preferred-Languages: en",
  ];
  if (origin) lines.push(`Policy: ${origin}${SECURITY.policyPath}`, `Canonical: ${origin}/.well-known/security.txt`);
  return lines.join("\n") + "\n";
}

const originOrNull = (): string | null => { try { return publicOrigin(); } catch { return null; } };

@Controller(".well-known")
export class SecurityTxtController {
  @Get("security.txt") @OpenRead("RFC 9116: the security contact is open to anyone, with no person or session") @Header("Content-Type", "text/plain; charset=utf-8") @Header("Cache-Control", "public, max-age=3600")
  get(): string { return securityTxt(new Date(), SUPPORT_INBOX(), originOrNull()); }
}
