// PF-19mi part 3 (R1.52; AG-10-10 rule 3): the front office registers its matcher (leads' and prospects' addresses,
// front-office/mail-match/matcher.ts) on the platform's MailMatchRegistry (features/platform-mailbox-sync.ts), and its
// labeller for `prospect` notification items (an email filed to a prospect tells its owner, AG-10-11).
import { Inject, Injectable, type OnModuleInit } from "@nestjs/common";
import { MailMatchRegistry } from "../../../ports/mail-match.ts";
import { Db } from "../core.ts";
import type { Feature } from "../features.ts";
import { FrontOfficeMailMatcher } from "../front-office/mail-match/matcher.ts";
import { ProspectNotificationLabels } from "../front-office/mail-match/prospect-labels.ts";

@Injectable()
export class FrontOfficeMailMatch implements OnModuleInit {
  constructor(@Inject(Db) private readonly db: Db, @Inject(MailMatchRegistry) private readonly registry: MailMatchRegistry) {}
  onModuleInit() { if (!this.registry.matchers().some((m) => m instanceof FrontOfficeMailMatcher)) this.registry.register("front-office", new FrontOfficeMailMatcher(this.db)); }
}

export default { controllers: [], providers: [FrontOfficeMailMatch, ProspectNotificationLabels] } satisfies Feature;
