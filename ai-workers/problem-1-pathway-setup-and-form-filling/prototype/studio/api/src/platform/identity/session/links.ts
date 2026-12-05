// PF-4bs part 4 (concept r3 §5, N5): the absolute links staff emails carry (the invitation, the set-password link). The host
// is STUDIO_PUBLIC_URL, set by the stack to the host that answers today; on a local copy without it, this port on localhost
// (as the other links of the app). Anywhere but a local copy (staging's `test`, and production) an unset or unusable
// STUDIO_PUBLIC_URL, or an http one, refuses the link: a staff email there never carries a relative link or a localhost one.
import { ConfigRefused, platformConfig } from "../../config/settings.ts";
import { problem } from "../keys.ts";

const environmentOf = (): string => { try { return platformConfig().environment; } catch (e) { if (e instanceof ConfigRefused) return "local"; throw e; } };

/** The app's public origin for staff emails (no trailing slash), or 503 LINK_HOST_NOT_SET outside a local copy without an https one. */
export function publicOrigin(env: NodeJS.ProcessEnv = process.env, environment = environmentOf()): string {
  const raw = env.STUDIO_PUBLIC_URL?.trim();
  let origin: string | null = null;
  try { if (raw) { const u = new URL(raw); if (u.protocol === "https:" || (u.protocol === "http:" && environment === "local")) origin = u.origin; } } catch { origin = null; }
  if (origin) return origin;
  if (environment !== "local") return problem(503, "Links not set up", "This server cannot send sign-in links yet: its public https address (STUDIO_PUBLIC_URL) is not set.", { code: "LINK_HOST_NOT_SET" });
  return `http://localhost:${env.STUDIO_PORT ?? 4400}`;
}

/** An absolute link to a path of the app (a path that is already absolute is kept). */
export const publicLink = (path: string, env: NodeJS.ProcessEnv = process.env, environment?: string): string =>
  /^https?:\/\//.test(path) ? path : `${publicOrigin(env, environment)}${path.startsWith("/") ? "" : "/"}${path}`;
