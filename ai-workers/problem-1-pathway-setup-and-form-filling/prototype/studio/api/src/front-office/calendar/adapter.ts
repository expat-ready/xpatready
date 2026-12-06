// FO-3s5 (R1.43): the server's calendar binding, made once. On PLATFORM_ENVIRONMENT=local the copy binds CalendarPort's
// fake (ports/fakes/calendar.fake.ts) with three Sample calendars (one read only), its consent page the copy's own stand-in
// (fake-calendar-page.ts), and the tokens sealed by the server's box (AES-GCM when the key ring is set, else the fake
// box, local only). In test and production the Google adapter (FO-3s2) is bound here once it is on main; until then the
// calendar is off there: My account → Calendar says it is not available and booking uses Expat Ready's hours only.
// Microsoft (FO-3s3) is R1.43-later (P-621, P-916): its button stays hidden.
import { createHmac, randomBytes } from "node:crypto";
import type { CalendarPort, CalendarProvider } from "../../../../ports/calendar.port.ts";
import { fakeCalendar, type CalendarFake } from "../../../../ports/fakes/calendar.fake.ts";
import { fakeSecretBox, type SecretBoxPort } from "../../../../ports/secret-box.ts";
import type { SecretBoxKeys } from "../../platform/config/settings.ts";
import { aesGcmSecretBox } from "../../platform/secret-box/aes-gcm.ts";
import { FAKE_CALENDAR_ROUTE } from "./fake-calendar-page.ts";

export const NOT_BOUND = "Calendar connection is not available on this server yet (no calendar adapter is bound).";

export type CalendarBinding = { port: CalendarPort | null; box: SecretBoxPort | null; fake: CalendarFake | null; providers: CalendarProvider[]; notReady: string | null; signinKey: Buffer | null };

/** The key the sign-in cookie's mark is made with (routes.ts), the same in every task of a server and across restarts
 *  (fresh review I2: production runs 2 tasks, unpinned): an HMAC of the key ring's current key with its own label, never
 *  the key itself. With no key ring: a random key on a local copy only (one process), else none (no sign-in). */
export function signinKeyOf(ring: SecretBoxKeys | null, environment: string | undefined): Buffer | null {
  const k = ring?.keys.get(ring.current);
  if (k) return createHmac("sha256", Buffer.from(k.reveal(), "base64")).update("expatready calendar sign-in v1").digest();
  return environment === "local" ? randomBytes(32) : null;
}

/** The binding for one server's settings (testable without a start). */
export function makeCalendarBinding(s: { environment: string | undefined; ring: SecretBoxKeys | null; appUrl: string }): CalendarBinding {
  if (s.environment !== "local") return { port: null, box: null, fake: null, providers: [], notReady: NOT_BOUND, signinKey: signinKeyOf(s.ring, s.environment) };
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
  return { port: local, box: s.ring ? aesGcmSecretBox(s.ring) : fakeSecretBox(), fake: local, providers: ["GOOGLE"], notReady: null, signinKey: signinKeyOf(s.ring, s.environment) };
}
