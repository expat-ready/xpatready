// CS-98r (P-588 (1)): the corporate rule tables are platform-wide and the app role cannot write them (migration
// cs98r_rule_tables); an approved rule file is written on this one named use, with one firm-less platform.bypass line.
import { defineBypassUse } from "./platform/firm-scope.ts";

export const CORPORATE_RULES_APPLY = defineBypassUse("configurator.corporate-rules.apply", { why: "a second person's approval writes an imported corporate rule file to the platform-wide rule tables, (and its proposer's withdraw before a release puts back the rules it replaced), which the app role may only read (CS-98r, P-588 (1)); no firm's rows", routes: [/^POST \/api\/library\/changes\/[^/]+\/(approve|withdraw)$/i], direct: true, audit: "platform" });
