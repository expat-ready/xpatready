// PF-11x-p2 (A601: the full download holds form, scan and receipt files): the case side keeps filled forms, validated
// copies, signed scans and fee receipts on the server's working-files disk (VAR_ROOT), not in the file store. Their export
// file key is `disk:<absolute path>`; this reads one only when its real path is inside the working-files folder and its
// bytes match the row's sha256, else null (the package then names it missing in the README, never fails the download).
import { createHash } from "node:crypto";
import { readFile, realpath } from "node:fs/promises";
import { sep } from "node:path";
import { VAR_ROOT } from "../../core.ts";

export const DISK_KEY = "disk:";
export const diskKey = (abs: string) => `${DISK_KEY}${abs}`;

/** The bytes at a `disk:` key, or null (outside the working files, missing, or not the bytes its row's sha256 names). */
export async function readDiskFile(key: string, sha256: string, root = VAR_ROOT): Promise<Uint8Array | null> {
  if (!key.startsWith(DISK_KEY)) return null;
  try {
    const [real, base] = await Promise.all([realpath(key.slice(DISK_KEY.length)), realpath(root)]);
    if (!real.startsWith(base + sep)) return null;
    const bytes = await readFile(real);
    return createHash("sha256").update(bytes).digest("hex") === sha256 ? new Uint8Array(bytes) : null;
  } catch { return null; }
}
