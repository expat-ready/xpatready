// FO-11 (b), (c): a stand-in for Meta's Graph API over the recorded answers beside this file (README.md), as a FetchLike.
// It checks what the real API would: the token in the Authorization header (never the URL), our app id and secret on the
// code exchange only, a code once, the account's own number. Switches: revoke, stall, offerCanada. Its log keeps every
// request (method, URL, headers, body) so a test can look for a token where it must never be.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { FetchLike } from "../../../api/src/platform/oauth/oauth.ts";

const load = (f: string): unknown => JSON.parse(readFileSync(join(import.meta.dirname, f), "utf8"));
export const APP_ID = "100000000000000", APP_SECRET = "0123456789abcdef0123456789abcdef";
export const WABA = "100000000000001", PHONE = "200000000000001", PHONE_B = "200000000000002";
export const TOKEN = (load("token.json") as { access_token: string }).access_token;
export type Seen = { method: string; url: string; headers: Record<string, string>; body?: string };

export function metaServer() {
  const codes = new Set<string>(), log: Seen[] = [];
  let n = 0, canada = true, mode: "ok" | "revoked" | "stalled" | "error500" = "ok", failSubscribe = false;
  const held = new Map<string, string>();   // the two-step PIN each number holds once registered
  const answer = (status: number, f: string | unknown) => ({ status, json: async () => (typeof f === "string" ? load(f) : f), text: async () => JSON.stringify(typeof f === "string" ? load(f) : f) });
  const fetch: FetchLike = async (raw, init) => {
    log.push({ method: init.method, url: raw, headers: { ...init.headers }, ...(init.body ? { body: init.body } : {}) });
    if (mode === "stalled") { await new Promise((_, rej) => { init.signal?.addEventListener("abort", () => rej(new Error("aborted"))); }); }
    const u = new URL(raw);
    if (u.hostname !== "graph.facebook.com" || !u.pathname.startsWith("/v24.0/")) return answer(404, "not-found.json");
    const path = u.pathname.slice("/v24.0/".length);
    if (path === "oauth/access_token") {
      if (u.searchParams.get("client_id") !== APP_ID || u.searchParams.get("client_secret") !== APP_SECRET) return answer(400, "code-refused.json");
      return codes.delete(u.searchParams.get("code") ?? "") ? answer(200, "token.json") : answer(400, "code-refused.json");
    }
    if (u.searchParams.has("access_token") || u.searchParams.has("client_secret")) return answer(400, "code-refused.json");
    if (init.headers.authorization !== `Bearer ${TOKEN}` || mode === "revoked") return answer(401, "token-revoked.json");
    if (init.method === "GET" && path === `${WABA}/phone_numbers`) return answer(200, "phone-numbers.json");
    if (init.method === "GET" && path === PHONE) return answer(200, "phone-number.json");
    if (init.method === "GET" && path === PHONE_B) return answer(200, "phone-number-b.json");
    const reg = /^([0-9]+)\/register$/.exec(path);
    if (init.method === "POST" && reg && (reg[1] === PHONE || reg[1] === PHONE_B)) {
      const num = reg[1]!;
      const b = JSON.parse(init.body ?? "{}") as { messaging_product?: string; pin?: string; data_localization_region?: string };
      if (b.messaging_product !== "whatsapp" || !/^[0-9]{6}$/.test(b.pin ?? "")) return answer(400, "region-refused.json");
      if (mode === "error500") return answer(500, { error: { message: "An unexpected error has occurred.", type: "OAuthException", code: 2 } });
      if (held.has(num) && held.get(num) !== b.pin) return answer(400, "pin-mismatch.json");
      if (b.data_localization_region !== undefined && (!canada || b.data_localization_region !== "CA")) return answer(400, "region-refused.json");
      held.set(num, b.pin!);
      return answer(200, "success.json");
    }
    if (init.method === "POST" && path === `${WABA}/subscribed_apps`) return failSubscribe ? answer(500, { error: { code: 2 } }) : answer(200, "success.json");
    if (init.method === "GET" && path === `${WABA}/message_templates`) return answer(200, u.searchParams.get("after") === "QVFIUjAy" ? "templates-page-2.json" : "templates-page-1.json");
    return answer(400, "not-found.json");
  };
  return {
    fetch, log,
    code() { const c = `AQSample${++n}${"c".repeat(12)}`; codes.add(c); return c; },
    offerCanada(on: boolean) { canada = on; },
    /** The PIN a number holds (an Owner's own from WhatsApp Manager), or null (two-step verification off); and what it holds. */
    holdPin(num: string, pin: string | null) { if (pin === null) held.delete(num); else held.set(num, pin); }, heldPin(num: string) { return held.get(num) ?? null; },
    failSubscribe(on: boolean) { failSubscribe = on; },
    error500() { mode = "error500"; },
    revoke() { mode = "revoked"; }, stall() { mode = "stalled"; }, restore() { mode = "ok"; },
  };
}
