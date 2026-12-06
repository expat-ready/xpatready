// PF-120 part 1 (R1.120; SA-5-49, SA-5-50, SA-5-4): what a firm sees of ExpatReady's own templates. Only the published
// wording, never a draft (drafts are closed to a firm's session by the database). A template that exists only for a
// feature is listed only for a firm with that feature (SA-5-49; FirmTemplateFeatures). An ExpatReady-owned email is read
// only: no firm edits, resets or switches it off (SA-5-50: 403 here; a firm's own copy is refused by the database).
// A firm's own wording of the other kinds is PF-19c's (/api/platform/templates), unchanged by this row.
import { Inject, Injectable } from "@nestjs/common";
import { Db } from "../../../core.ts";
import { firmScope } from "../../firm-scope.ts";
import { forbidden, problem, type StaffContext } from "../../identity/keys.ts";

/** Which features a firm has (SA-5-49). R1.121's firm capability switches are not built: until they are, the bound
 *  adapter answers "no" for every feature, so a feature-only template is offered to no firm (fail closed). */
export interface FirmTemplateFeatures { has(firmId: string, feature: string): Promise<boolean> }
export const FIRM_TEMPLATE_FEATURES = Symbol.for("platform.FirmTemplateFeatures");
@Injectable()
export class NoFirmFeatures implements FirmTemplateFeatures { async has(): Promise<boolean> { return false; } }

const notFound = (): never => problem(404, "Not found", "No such ExpatReady template.", { code: "NOT_FOUND" });

@Injectable()
export class FirmGlobalTemplates {
  constructor(@Inject(Db) private readonly db: Db, @Inject(FIRM_TEMPLATE_FEATURES) private readonly features: FirmTemplateFeatures) {}

  /** The entries offered to the firm: no feature needed, or one the firm has. */
  private async offered(firmId: string, key?: string) {
    const entries = await this.db.platTemplateCatalogue.findMany({ where: key ? { key } : {}, orderBy: { key: "asc" },
      select: { key: true, name: true, kind: true, recipient: true, channels: true, defaultPurpose: true, featureOnly: true } });
    const out: typeof entries = [];
    for (const e of entries) if (!e.featureOnly || await this.features.has(firmId, e.featureOnly)) out.push(e);
    return out;
  }

  /** Each template's newest published version per channel and language (the platform's own rows, no firm). */
  private async published(keys: string[], words: boolean) {
    const rows = await this.db.msgTemplateVersion.findMany({
      where: { firmId: null, template: { owner: "PLATFORM", firmId: null, key: { in: keys } } }, orderBy: { version: "desc" },
      select: { version: true, subject: words, body: words, publishedAt: true, template: { select: { key: true, channel: true, language: true } } },
    });
    const seen = new Set<string>();
    return rows.filter((r) => { const k = `${r.template.key}:${r.template.channel}:${r.template.language}`; if (seen.has(k)) return false; seen.add(k); return true; });
  }

  /** GET /api/platform/global-templates. */
  async list(s: StaffContext) {
    const { firmId } = firmScope(s.firmId);
    const entries = await this.offered(firmId), pub = await this.published(entries.map((e) => e.key), false);
    return { templates: entries.map((e) => ({ key: e.key, name: e.name, kind: e.kind, recipient: e.recipient, channels: e.channels, purpose: e.defaultPurpose,
      readOnly: e.kind === "EXPATREADY_EMAIL", published: pub.filter((p) => p.template.key === e.key).map((p) => ({ channel: p.template.channel, language: p.template.language, version: p.version })) })) };
  }

  /** GET /api/platform/global-templates/:key: the published wording, read only for an ExpatReady email. */
  async read(s: StaffContext, key: string) {
    const { firmId } = firmScope(s.firmId);
    const [e] = await this.offered(firmId, key);
    if (!e) notFound();
    const pub = await this.published([e.key], true);
    return { key: e.key, name: e.name, kind: e.kind, recipient: e.recipient, channels: e.channels, purpose: e.defaultPurpose, readOnly: e.kind === "EXPATREADY_EMAIL", canEdit: false,
      wording: pub.map((p) => ({ channel: p.template.channel, language: p.template.language, version: p.version, subject: p.subject, body: p.body, publishedAt: p.publishedAt })) };
  }

  /** PUT :key, POST :key/reset, POST :key/switch-off: SA-5-50's refusal for an ExpatReady email; the other kinds are changed
   *  in the firm's own templates (PF-19c), never here. */
  async refuseChange(s: StaffContext, key: string, what: "edit" | "reset" | "switch off") {
    const { firmId } = firmScope(s.firmId);
    const [e] = await this.offered(firmId, key);
    if (!e) notFound();
    if (e.kind === "EXPATREADY_EMAIL") forbidden(`This is an ExpatReady-owned email: no firm can ${what} it; you can read it (SA-5-50).`, "EXPATREADY_OWNED");
    return problem(409, "Change it in your templates", `ExpatReady's own wording is not changed here: ${what === "edit" ? "edit" : what} your firm's version of this message in your templates.`, { code: "USE_FIRM_TEMPLATES" });
  }
}
