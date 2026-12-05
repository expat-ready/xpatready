// PF-4pa part 1 (R1.62, map row 62; AG-15-3): a client's password, behind ClientCredentialPort. Two adapters:
// * local (PLATFORM_IDENTITY=local): a scrypt hash in platform_client_credential, written by nothing else. Parameters
//   (Sample): N=2^17, r=8, p=1, 64-byte key, 16-byte salt. Source: OWASP Password Storage Cheat Sheet, "Password Hashing
//   Algorithms" summary (cheatsheets/Password_Storage_Cheat_Sheet.md line 12, read 2 Dec 2026): "If Argon2id is not
//   available, use scrypt with a minimum CPU/memory cost parameter of (2^17), a minimum block size of 8 (1024 bytes), and
//   a parallelization parameter of 1." node:crypto only (no new package; Argon2id is not in node:crypto).
// * cognito: refuses with PF-4p's words until the client pool is wired (not this row), so a link stays live.
// The password is never logged, stored in clear, echoed or written on a line; only the derived key and its salt are kept.
import { randomBytes, scrypt as scryptCb, timingSafeEqual, type ScryptOptions } from "node:crypto";
import type { Prisma } from "@prisma/client";
import { platformConfig } from "../config/settings.ts";
import { firmScope } from "../firm-scope.ts";
import { problem } from "../identity/keys.ts";

type Tx = Prisma.TransactionClient;
export const CLIENT_CREDENTIAL_PORT = Symbol("ClientCredentialPort");
export type CredentialOf = { firmId: string; accountId: string };

export interface ClientCredentialPort {
  readonly via: "local" | "cognito";
  /** Sets (or replaces) the account's password (or what `prepare` made of it), in the caller's transaction and firm. */
  setPassword(tx: Tx, who: CredentialOf, password: string | Prepared, at?: Date): Promise<void>;
  /** True when the password is the account's; false for a wrong one or an account with none. */
  verify(tx: Tx, who: CredentialOf, password: string): Promise<boolean>;
  /** Work that may be slow (a key derivation) done before the caller's transaction opens; setPassword then only writes. */
  prepare?(password: string): Promise<Prepared>;
}
export type Prepared = { hash: string; salt: string; params: string };

/** Sample (OWASP's scrypt line, above). maxmem: scrypt needs 128 * N * r bytes (128 MiB here); node's default is 32 MiB. */
export const SCRYPT = { N: 2 ** 17, r: 8, p: 1, keyLen: 64, saltLen: 16 } as const;
const paramsOf = (s: { N: number; r: number; p: number; keyLen: number }) => `scrypt:N=${s.N},r=${s.r},p=${s.p},len=${s.keyLen}`;
const derive = (password: string, salt: Buffer, s: { N: number; r: number; p: number; keyLen: number }) => new Promise<Buffer>((ok, no) => {
  const o: ScryptOptions = { N: s.N, r: s.r, p: s.p, maxmem: 128 * s.N * s.r + 16 * 1024 * 1024 };
  scryptCb(password.normalize("NFC"), salt, s.keyLen, o, (e, k) => (e ? no(e) : ok(k)));
});
const PARAMS = /^scrypt:N=(\d+),r=(\d+),p=(\d+),len=(\d+)$/;

export class LocalClientCredential implements ClientCredentialPort {
  readonly via = "local" as const;
  /** settings: the test may pass smaller ones only through this constructor; the app always uses SCRYPT. */
  constructor(private readonly settings: { N: number; r: number; p: number; keyLen: number; saltLen: number } = SCRYPT) {}

  async prepare(password: string): Promise<Prepared> {
    const salt = randomBytes(this.settings.saltLen);
    const key = await derive(password, salt, this.settings);
    return { hash: key.toString("base64"), salt: salt.toString("base64"), params: paramsOf(this.settings) };
  }

  /** at: the caller's clock (PlatformClock), so set_at agrees with the other times of its transaction (review nit). */
  async setPassword(tx: Tx, who: CredentialOf, password: string | Prepared, at: Date = new Date()): Promise<void> {
    const p = typeof password === "string" ? await this.prepare(password) : password;
    await tx.platClientCredential.upsert({ where: { accountId: who.accountId }, create: { ...firmScope(who.firmId), accountId: who.accountId, ...p, setAt: at }, update: { ...p, setAt: at }, select: { accountId: true } });
  }

  async verify(tx: Tx, who: CredentialOf, password: string): Promise<boolean> {
    const row = await tx.platClientCredential.findFirst({ where: firmScope(who.firmId, { accountId: who.accountId }), select: { hash: true, salt: true, params: true } });
    const m = row && PARAMS.exec(row.params);
    if (!row || !m) return false;
    const want = Buffer.from(row.hash, "base64");
    const got = await derive(password, Buffer.from(row.salt, "base64"), { N: Number(m[1]), r: Number(m[2]), p: Number(m[3]), keyLen: Number(m[4]) });
    return got.length === want.length && timingSafeEqual(got, want);
  }
}

/** Until the client Cognito pool is wired (not this row): every call refuses in PF-4p's words; nothing is written. */
export class CognitoClientCredentialNotSetUp implements ClientCredentialPort {
  readonly via = "cognito" as const;
  private refuse(): never { return problem(401, "Sign in again", "Client sign-in is not set up on this server yet.", { code: "SIGN_IN_NOT_SET_UP" }); }
  async prepare(): Promise<Prepared> { return this.refuse(); }
  async setPassword(): Promise<void> { return this.refuse(); }
  async verify(): Promise<boolean> { return this.refuse(); }
}

/** The adapter this server's configuration names: local with PLATFORM_IDENTITY=local, otherwise the refusing one. */
export function clientCredentialPortFromConfig(): ClientCredentialPort {
  return platformConfig().identity.via === "local" ? new LocalClientCredential() : new CognitoClientCredentialNotSetUp();
}
