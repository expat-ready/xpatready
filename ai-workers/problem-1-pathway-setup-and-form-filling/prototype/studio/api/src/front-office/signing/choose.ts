// FO-6v part 2 (R1.54; QA-851; P-561, P-563, P-916): which adapter this server binds as the process's SigningPort (the
// retainer's and any document's signing, handlers.ts `signingPort()`), read from PF-24's one loader (config/settings.ts),
// never from process.env. FO-3c's consultation agreement keeps its own fake (booking/consultation-agreement/controller.ts)
// until its own row binds it (break m4). Rules:
//  * PLATFORM_BOLDSIGN_API_KEY and PLATFORM_BOLDSIGN_WEBHOOK_SECRET both set → BoldSign (adapters/boldsign.ts), in every
//    environment: the founder's Mac runs the sandbox with PLATFORM_ENVIRONMENT=local and the sandbox key.
//  * otherwise on a lane copy (local) or on staging (test) → the fake with the server's own stand-in signing page (FO-6
//    part 4c; STAGING-STAND-IN-SIGNING, Lead 15, 18 Dec: staging runs as `test`, deploy/cdk/lib/service.ts, and the
//    in-memory fake's links were never opened, so a retainer could not be signed there);
//  * otherwise (production, or no environment, without the webhook secret) → the process's default in-memory fake, as
//    before, never the stand-in page. A half-set BoldSign gives one start-up line naming the missing setting (never a
//    value). The deploy does not supply the webhook secret yet (deploy/cdk/lib/service.ts is a pipeline file, the
//    founder's to merge): until it does, staging keeps starting, on the stand-in page.
// The keys reach the adapter only as PF-24's `Secret` (prints "[secret NAME]"); nothing here logs or returns a value.
// Test: tests/check_fo6v_bind.ts.
import type { Secret } from "../../platform/config/secret.ts";
import { BOLDSIGN_SIGN_PAGE, boldSignSigning } from "./adapters/boldsign.ts";
import { fakeSigning, type SigningPort } from "./port.ts";

export type SigningAdapter = "boldsign" | "fake-page" | "fake";
/** Where the stand-in signing page may exist: a lane copy and staging. Never production (fake-page.ts fails the start). */
export const STAND_IN_ENVIRONMENTS: readonly string[] = Object.freeze(["local", "test"]);   // frozen: break m4
export type BoldSignSettings = Readonly<{ apiKey: Secret | null; webhookSecret: Secret | null }>;
export type SigningChoice = Readonly<{ adapter: SigningAdapter; note: string | null }>;

/** The adapter for an environment and the loader's BoldSign settings; `note` is the start-up line when BoldSign is half set. */
export function signingChoiceOf(environment: string | undefined, boldsign: BoldSignSettings | null): SigningChoice {
  if (boldsign?.apiKey && boldsign.webhookSecret) return { adapter: "boldsign", note: null };
  const note = boldsign?.apiKey ? "e-signature: PLATFORM_BOLDSIGN_WEBHOOK_SECRET is not set, so BoldSign is not bound on this server; signing runs on the stand-in (FO-6v part 2)" : null;
  return { adapter: STAND_IN_ENVIRONMENTS.includes(environment ?? "") ? "fake-page" : "fake", note };
}

/** SEC-2c: the signing page's origin our pages frame for a choice: BoldSign's page when it is bound, else none (the
 *  stand-in page is same-origin; the in-memory fake's links are never opened). Read by security-headers.ts's frame-src. */
export function signingFrameOrigin(choice: SigningChoice): string | null {
  return choice.adapter === "boldsign" ? BOLDSIGN_SIGN_PAGE : null;
}

type Fetch = (url: string, init: RequestInit) => Promise<Response>;
/** The port for a choice: BoldSign with the two secrets, the fake whose links open `linkBase`'s stand-in page, or null (keep
 *  the process's default fake). `fetch` is for tests only (the recorded stand-in vendor); the app passes none. */
export function chooseSigning(choice: SigningChoice, boldsign: BoldSignSettings | null, o: { now: () => Date; linkBase: () => string | null; fetch?: Fetch }): SigningPort | null {
  if (choice.adapter === "boldsign") {
    // Review nit 2: a BoldSign choice with settings that lack a secret is a programming error, said by name (never a value).
    if (!boldsign?.apiKey || !boldsign.webhookSecret) throw new Error("e-signature: BoldSign chosen without PLATFORM_BOLDSIGN_API_KEY and PLATFORM_BOLDSIGN_WEBHOOK_SECRET");
    return boldSignSigning({ apiKey: boldsign.apiKey, webhookSecret: boldsign.webhookSecret, now: o.now, fetch: o.fetch });
  }
  if (choice.adapter === "fake-page") return fakeSigning({ now: o.now, linkBase: o.linkBase });
  return null;
}
