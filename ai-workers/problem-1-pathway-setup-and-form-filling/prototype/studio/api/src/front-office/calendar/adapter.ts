// FO-3s5 (R1.43): the server's calendar binding, made once. On PLATFORM_ENVIRONMENT=local the copy binds CalendarPort's
// fake (ports/fakes/calendar.fake.ts) with three Sample calendars (one read only), its consent page the copy's own stand-in
// (fake-calendar-page.ts), and the tokens sealed by the server's box (AES-GCM when the key ring is set, else the fake
// box, local only). FO-3s6: in test and production the Google adapter (FO-3s2) is bound when the server has Google's client
// pair, the key ring and an https public address (STUDIO_PUBLIC_URL, publicOrigin()); its redirect is that address plus
// CALENDAR_CALLBACK_PATH, never a localhost one, and its tokens are sealed by the ring's AES-GCM box, never the fake's.
// Missing any of the three, the calendar is off there: My account → Calendar says it is not available and booking uses
// Expat Ready's hours only. Never the fake off local. Microsoft (FO-3s3) is R1.43-later (P-621, P-916): its button stays hidden.
import { createHmac, randomBytes } from "node:crypto";
import type { CalendarPort, CalendarProvider } from "../../../../ports/calendar.port.ts";
import { fakeCalendar, type CalendarFake } from "../../../../ports/fakes/calendar.fake.ts";
import { fakeSecretBox, type SecretBoxPort } from "../../../../ports/secret-box.ts";
import type { Secret } from "../../platform/config/secret.ts";
import type { SecretBoxKeys } from "../../platform/config/settings.ts";
import type { FetchLike } from "../../platform/oauth/oauth.ts";
import { publicOrigin } from "../../platform/identity/session/links.ts";
import { aesGcmSecretBox } from "../../platform/secret-box/aes-gcm.ts";
import { FAKE_CALENDAR_ROUTE } from "./fake-calendar-page.ts";
import { GoogleCalendarAdapter } from "./google.adapter.ts";

export const NOT_BOUND = "Calendar connection is not available on this server yet (no calendar adapter is bound).";

/** Where the provider sends the browser back (routes.ts, CalendarCallbackController). */
export const CALENDAR_CALLBACK_PATH = "/api/public/calendar/callback";

/** `origin`: the app's address the links of this binding use (the redirect, the health job's email link); null when unbound off local. */
export type CalendarBinding = { port: CalendarPort | null; box: SecretBoxPort | null; fake: CalendarFake | null; providers: CalendarProvider[]; notReady: string | null; signinKey: Buffer | null; origin: string | null };
export type GooglePair = Readonly<{ clientId: string | null; clientSecret: Secret | null }>;

/** The key the sign-in cookie's mark is made with (routes.ts), the same in every task of a server and across restarts
 *  (fresh review I2: production runs 2 tasks, unpinned): an HMAC of the key ring's current key with its own label, never
 *  the key itself. With no key ring: a random key on a local copy only (one process), else none (no sign-in). */
export function signinKeyOf(ring: SecretBoxKeys | null, environment: string | undefined): Buffer | null {
  const k = ring?.keys.get(ring.current);
  if (k) return createHmac("sha256", Buffer.from(k.reveal(), "base64")).update("expatready calendar sign-in v1").digest();
  return environment === "local" ? randomBytes(32) : null;
}

/** A loopback host (review r1 Nit 1): never a server's public address, so never Google's redirect off local. */
const LOOPBACK = /^(localhost|.*\.localhost|127(\.\d{1,3}){3}|\[::1\]|0\.0\.0\.0|\[::\])$/i;

/** A public DNS name (break r1 m1): dot-separated labels and a letters-or-punycode last label; no IP, no wildcard. */
const DNS_NAME = /^(?=.{1,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+([a-z]{2,63}|xn--[a-z0-9-]{1,59})$/;

/** The https origin off local, or null (FO-3s6 BR-2: publicOrigin refuses an unset, unusable or http address there; here a
 *  loopback, IP or wildcard host, and an address with a user part, which can name another host, are refused too). */
function httpsOrigin(env: NodeJS.ProcessEnv, environment: string): string | null {
  if ((env.STUDIO_PUBLIC_URL ?? "").includes("@")) return null;
  try {
    const o = publicOrigin(env, environment), host = new URL(o).hostname;
    return o.startsWith("https://") && !LOOPBACK.test(host) && DNS_NAME.test(host) ? o : null;
  } catch { return null; }
}

/** The binding for one server's settings (testable without a start). `google` and `publicEnv` (STUDIO_PUBLIC_URL's source,
 *  process.env by default) are read off local only (FO-3s6); `fetch` is for tests (Google's recorded replies), never set by the app. */
export function makeCalendarBinding(s: { environment: string | undefined; ring: SecretBoxKeys | null; appUrl: string; google?: GooglePair | null; publicEnv?: NodeJS.ProcessEnv; fetch?: FetchLike }): CalendarBinding {
  if (s.environment !== "local") {
    const signinKey = signinKeyOf(s.ring, s.environment);
    const off: CalendarBinding = { port: null, box: null, fake: null, providers: [], notReady: NOT_BOUND, signinKey, origin: null };
    // BR-1: the pair AND the ring AND (BR-2) an https public address, else off; never the fake.
    const g = s.google, origin = s.environment ? httpsOrigin(s.publicEnv ?? process.env, s.environment) : null;
    if (!g?.clientId || !g.clientSecret || !s.ring || !signinKey || !origin) return off;
    const box = aesGcmSecretBox(s.ring);
    const port = new GoogleCalendarAdapter({ clientId: g.clientId, clientSecret: g.clientSecret, redirectUri: `${origin}${CALENDAR_CALLBACK_PATH}`, box, fetch: s.fetch });
    return { port, box, fake: null, providers: ["GOOGLE"], notReady: null, signinKey, origin };
  }
  const fake = fakeCalendar();
  fake.setCalendars([
    { id: "primary", name: "My calendar (Sample)", primary: true, can_write: true },
    { id: "family", name: "Family (Sample)", primary: false, can_write: true },
    { id: "holidays", name: "Holidays (Sample, read only)", primary: false, can_write: false },
  ]);
  const authUrl = fake.authUrl.bind(fake);
  // The consent page is the copy's own stand-in (the fake's own address names no host that answers).
  const local: CalendarFake = Object.assign(fake, {
    async authUrl(provider: CalendarProvider, state: Parameters<CalendarPort["authUrl"]>[1]) {
      const { url } = await authUrl(provider, state);
      return { url: `${s.appUrl}/${FAKE_CALENDAR_ROUTE}/consent?state=${new URL(url).searchParams.get("state") ?? ""}` };
    },
  });
  return { port: local, box: s.ring ? aesGcmSecretBox(s.ring) : fakeSecretBox(), fake: local, providers: ["GOOGLE"], notReady: null, signinKey: signinKeyOf(s.ring, s.environment), origin: s.appUrl };
}
