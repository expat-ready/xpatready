// PL-16c (CR-363): the author accepts a placement's client wording (api/src/client-words-release.ts).
import type { Feature } from "../features.ts";
import { ClientWordsRelease, ClientWordsReleaseController } from "../client-words-release.ts";
export default { controllers: [ClientWordsReleaseController], providers: [ClientWordsRelease] } satisfies Feature;
