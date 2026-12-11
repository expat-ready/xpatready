// PL-5 (R1.80): GET /.well-known/security.txt (RFC 9116), open to anyone.
import type { Feature } from "../features.ts";
import { SecurityTxtController } from "../platform/trust/security-txt.ts";

export default { controllers: [SecurityTxtController] } satisfies Feature;
