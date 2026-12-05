// FO-5 (contracts §2.3, §7): retainer and consultation agreements: templates, drafts, versions, send check, withdraw,
// Signed offline and download links (api/src/front-office/retainers/), on the local FilesPort and the docxtemplater
// DocumentRenderPort. The service takes the app's database, the file store and the platform clock (PF-4's).
// PF-15: the file store is EntitledFiles (LocalFiles with the storage limit on new keys; api/src/platform/entitlements/);
// StorageWatch is optional (an app of this feature alone, as check_fo13i's, still enforces the limit, without the marks).
// FO-5p: RetainerPreview (preview/) previews a template with a real record or Sample values, and "Send me a test".
// FO-6 part 4d: RetainerSignedFiles serves the e-signed copy and its evidence through the same download link and route.
import { Inject } from "@nestjs/common";
import type { Feature } from "../features.ts";
import { Db } from "../core.ts";
import { FileLinks, LocalFiles } from "../front-office/files.ts";
import { RetainersController } from "../front-office/retainers/routes.ts";
import { Retainers } from "../front-office/retainers/service.ts";
import { RetainerSignedFiles } from "../front-office/retainers/e-signed-files.ts";
import { RetainerPreviewController } from "../front-office/retainers/preview/routes.ts";
import { RetainerPreview } from "../front-office/retainers/preview/service.ts";
import { PlatformClock } from "../platform/identity/port.ts";
import { EntitledFiles, StorageWatch } from "../platform/entitlements/storage.ts";
import { boundFiles, filesProviders } from "../platform/files/choose.ts";
import { gatedFiles } from "../platform/files/scan/gate.ts";
[Db, LocalFiles, PlatformClock].forEach((t, i) => Inject(t)(Retainers, undefined, i));
export default { controllers: [RetainersController, RetainerPreviewController], providers: [{ provide: LocalFiles, useFactory: (db: Db, clock: PlatformClock, watch?: StorageWatch) => gatedFiles(db, new EntitledFiles(db, () => clock.now(), watch ?? null, boundFiles())), inject: [Db, PlatformClock, { token: StorageWatch, optional: true }] }, filesProviders[1]!, FileLinks, Retainers, RetainerSignedFiles, RetainerPreview] } satisfies Feature;
