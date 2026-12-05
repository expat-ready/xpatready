// FO-6 part 3: the signing provider's webhook door, POST /api/hooks/signing/:provider. Public under /api/hooks as Stripe's (no session: the provider
// signs the body, the adapter checks it), rate limited per caller address (rolling minute, Sample 120), never a 500 for a
// hostile call. The request is found by the provider's document id under PF-12's bypass use `front-office.signing.webhook`
// (declared in ./webhook.bypass.ts), then everything runs as its firm (./service.ts).
// The body: the adapter verifies the exact bytes. FO-6v part 2: main.ts mounts `signingRawBody` (express.raw, before the
// app's JSON parser, as PF-5 did for Stripe), so the server hands the provider's own bytes over as a Buffer, used as is:
// BoldSign signs its raw body, whose spacing JSON.stringify would not keep. An app without the mount (a suite building
// this controller alone) still gets the JSON parser's object, written back with JSON.stringify, which gives the fake's
// bytes exactly (it writes its body with JSON.stringify); a vendor's call through that path fails its signature (400).
import { Controller, HttpCode, Inject, Param, Post, Req } from "@nestjs/common";
import express from "express";
import { z } from "zod";
import { parseInput } from "../../platform/http/input.ts";
import { problem } from "../../platform/identity/keys.ts";
import { signingPort } from "./handlers.ts";
import { Signing } from "./service.ts";

const WINDOW_MS = 60_000, MAX_PER_WINDOW = 120;   // Sample
const hits = new Map<string, number[]>();
function limited(key: string, now = Date.now()): boolean {
  const list = (hits.get(key) ?? []).filter((t) => now - t < WINDOW_MS);
  if (list.length >= MAX_PER_WINDOW) { hits.set(key, list); return true; }
  list.push(now); hits.set(key, list);
  if (hits.size > 10_000) for (const [k, v] of hits) if (!v.some((t) => now - t < WINDOW_MS)) hits.delete(k);
  return false;
}

/** FO-6v part 2: the webhook door reads its raw bytes (mounted in main.ts before the JSON parser), whatever its
 *  Content-Type, or none (break m1: a signed body with no Content-Type was refused). 1 MB: a webhook carries the
 *  document's properties, never its file (Sample limit). */
export function signingRawBody(app: { use: (...a: unknown[]) => unknown }) { app.use("/api/hooks/signing", express.raw({ type: () => true, limit: "1mb" })); }

/** The raw bytes the provider signed (see the header). */
export function hookBytes(body: unknown): Uint8Array | null {
  if (Buffer.isBuffer(body)) return new Uint8Array(body);
  if (typeof body === "string") return new TextEncoder().encode(body);
  if (body && typeof body === "object") { try { return new TextEncoder().encode(JSON.stringify(body)); } catch { return null; } }   // break m1: too deep → 400
  return null;
}

const HookBody = z.union([z.instanceof(Buffer), z.record(z.string().max(64), z.unknown())]);

@Controller("api/hooks/signing")
export class SigningHooksController {
  constructor(@Inject(Signing) private readonly signing: Signing) {}

  @Post(":provider") @HttpCode(200)
  // The body is read off the request (as Stripe's doors do): it is the provider's signed bytes, never a field form.
  async receive(@Param("provider") provider: string, @Req() req: { ip?: string; headers: Record<string, string | string[] | undefined>; body?: unknown }) {
    const body = req.body;
    // PF-28 (a bad id is 404): a provider this copy does not run is not found, before the body is read.
    if (typeof provider !== "string" || provider.toUpperCase() !== signingPort().provider) problem(404, "Not found", "No such signing provider here.", { code: "NOT_FOUND" });
    // PF-28: the body is a JSON object or raw bytes, nothing else; its fields are the provider's, checked by the adapter
    // after the signature (port.ts verifyWebhook's strict schema). Nothing is stored before both.
    // Review m1: anything but an object or raw bytes is not the provider's call: 400, as an unverified one.
    if (!Buffer.isBuffer(body) && (body === null || typeof body !== "object" || Array.isArray(body))) problem(400, "Not signed", "This call is not the signing provider's own.", { code: "SIGNATURE" });
    // QA-53 (a public write door, no person): an empty body to a provider we run is never its call: 400 before any look-up.
    if (!Buffer.isBuffer(body) && Object.keys(body as object).length === 0) problem(400, "Not signed", "This call is not the signing provider's own.", { code: "SIGNATURE" });
    const bytes = hookBytes(parseInput(HookBody, body));
    if (!bytes?.length) problem(400, "Not signed", "This call is not the signing provider's own.", { code: "SIGNATURE" });
    const headers = Object.fromEntries(Object.entries(req.headers).map(([k, v]) => [k.toLowerCase(), Array.isArray(v) ? undefined : v]));
    // FO-6v part 2, break M1: behind the load balancer every caller can share one address (no trust proxy), so a flood of
    // junk must not lock the provider out. Over the limit, a call is still taken when its signature verifies (one HMAC on
    // at most 1 MB); only unverified calls get 429.
    if (limited(req.ip ?? "unknown") && !(await signingPort().verifyWebhook({ headers, body: bytes! })))
      problem(429, "Too many requests", "Too many requests. Please wait a minute and try again.", { code: "TOO_MANY_REQUESTS" });
    return this.signing.receive(provider, { headers, body: bytes! });
  }
}
