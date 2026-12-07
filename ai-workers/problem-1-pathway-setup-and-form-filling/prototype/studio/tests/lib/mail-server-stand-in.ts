// PF-19mx: a local IMAP and SMTP stand-in for tests/check_pf19mx_imap.ts (no outside server, no network beyond
// 127.0.0.1). It speaks just enough of IMAP4rev1 (RFC 3501: CAPABILITY, LOGIN, LIST, LSUB, SELECT, EXAMINE, STATUS,
// UID SEARCH by UID range or Message-ID header, UID FETCH of UID, ENVELOPE, BODYSTRUCTURE, BODY.PEEK[1], APPEND with
// literals, NOOP, LOGOUT) and of SMTP (RFC 5321 with AUTH PLAIN and LOGIN, RFC 4954) for imapflow and nodemailer, over
// TLS with a throw-away self-signed certificate made by openssl. A plain (no TLS, no STARTTLS) IMAP listener exists only
// to prove the adapter refuses it. Messages are single-part text/plain, as the test writes them and as nodemailer
// builds a plain-text message. It is a test double, never used by the app.
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { createServer as netServer, type AddressInfo, type Server, type Socket } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createServer as tlsServer, type TLSSocket } from "node:tls";

type Msg = { uid: number; raw: string; at: Date };
type Folder = { uidValidity: number; uidNext: number; msgs: Msg[]; flags: string[] };
type Account = { password: string; folders: Map<string, Folder> };

/** Throw-away certificate for 127.0.0.1 and localhost (the test trusts it by passing it as the CA). */
function selfSigned(): { key: string; cert: string } {
  const dir = mkdtempSync(join(tmpdir(), "pf19mx-cert-"));
  try {
    execFileSync("openssl", ["req", "-x509", "-newkey", "rsa:2048", "-nodes", "-days", "1", "-subj", "/CN=localhost", "-addext", "subjectAltName=DNS:localhost,IP:127.0.0.1",
      "-keyout", join(dir, "key.pem"), "-out", join(dir, "cert.pem")], { stdio: "ignore" });
    return { key: readFileSync(join(dir, "key.pem"), "utf8"), cert: readFileSync(join(dir, "cert.pem"), "utf8") };
  } finally { rmSync(dir, { recursive: true, force: true }); }
}

const q = (s: string | null | undefined) => (s == null ? "NIL" : `"${s.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`);
/** The unfolded header block of a raw message, by lower-case name (first value). */
function headers(raw: string): Map<string, string> {
  const head = raw.split(/\r?\n\r?\n/)[0] ?? "", out = new Map<string, string>();
  for (const line of head.replace(/\r?\n[ \t]+/g, " ").split(/\r?\n/)) { const i = line.indexOf(":"); if (i > 0 && !out.has(line.slice(0, i).trim().toLowerCase())) out.set(line.slice(0, i).trim().toLowerCase(), line.slice(i + 1).trim()); }
  return out;
}
const bodyOf = (raw: string) => { const m = /\r?\n\r?\n/.exec(raw); return m ? raw.slice(m.index + m[0].length) : ""; };
function addrList(v: string | undefined): string {
  if (!v) return "NIL";
  const parts = v.split(",").map((x) => x.trim()).filter(Boolean).map((x) => {
    const m = /^(.*)<([^>]+)>$/.exec(x), name = m ? m[1]!.trim().replace(/^"|"$/g, "") : null, addr = (m ? m[2]! : x).trim(), at = addr.lastIndexOf("@");
    return `(${q(name || null)} NIL ${q(addr.slice(0, at))} ${q(addr.slice(at + 1))})`;
  });
  return parts.length ? `(${parts.join("")})` : "NIL";
}
function envelope(raw: string): string {
  const h = headers(raw);
  return `(${q(h.get("date"))} ${q(h.get("subject"))} ${addrList(h.get("from"))} ${addrList(h.get("from"))} ${addrList(h.get("from"))} ${addrList(h.get("to"))} ${addrList(h.get("cc"))} NIL ${q(h.get("in-reply-to"))} ${q(h.get("message-id"))})`;
}
function bodyStructure(raw: string): string {
  const h = headers(raw), ct = h.get("content-type") ?? "text/plain; charset=us-ascii";
  const [type, sub] = (ct.split(";")[0] ?? "text/plain").trim().toLowerCase().split("/");
  const charset = /charset="?([^";]+)"?/i.exec(ct)?.[1] ?? "us-ascii", cte = (h.get("content-transfer-encoding") ?? "7bit").toLowerCase(), body = bodyOf(raw);
  return `(${q(type)} ${q(sub)} ("charset" ${q(charset)}) NIL NIL ${q(cte)} ${Buffer.byteLength(body)} ${body.split(/\n/).length})`;
}
const literal = (s: string) => `{${Buffer.byteLength(s)}}\r\n${s}`;

/** Splits an IMAP argument list: atoms, quoted strings, parenthesised groups (kept whole) and literals (already inlined). */
function tokens(s: string): string[] {
  const out: string[] = []; let i = 0;
  while (i < s.length) {
    if (s[i] === " ") { i++; continue; }
    if (s[i] === '"') { let v = ""; i++; while (i < s.length && s[i] !== '"') { if (s[i] === "\\") i++; v += s[i++]; } i++; out.push(v); continue; }
    if (s[i] === "(") { let d = 0, j = i; do { if (s[j] === "(") d++; else if (s[j] === ")") d--; j++; } while (j < s.length && d > 0); out.push(s.slice(i, j)); i = j; continue; }
    let j = i; while (j < s.length && s[j] !== " ") j++; out.push(s.slice(i, j)); i = j;
  }
  return out;
}
/** UIDs a set such as "5", "3:7", "9:*", "1,4:6" names (RFC 3501 §9: "n:*" always includes the largest UID). */
function inSet(set: string, uid: number, max: number): boolean {
  return set.split(",").some((p) => { const [a, b] = p.split(":"); const lo = a === "*" ? max : Number(a), hi = b === undefined ? lo : b === "*" ? max : Number(b); return uid >= Math.min(lo, hi) && uid <= Math.max(lo, hi); });
}

export type MailServer = {
  imapPort: number; smtpPort: number; plainImapPort: number; ca: string;
  /** An account with an INBOX and, unless `sent` is false, a Sent folder (special use \Sent). */
  addAccount(user: string, password: string, opts?: { sent?: boolean }): void;
  setPassword(user: string, password: string): void;
  /** A message arrives in a folder (INBOX by default); its UID. */
  deliver(user: string, raw: string, folder?: string): number;
  folder(user: string, name: string): Msg[];
  /** The folder's UIDVALIDITY changes and every UID is renumbered (as after a server rebuild, RFC 3501 §2.3.1.1). */
  resetUidValidity(user: string, folder?: string): void;
  /** What SMTP accepted: envelope and raw message. */
  smtpReceived(): { from: string; to: string[]; raw: string; user: string }[];
  /** IMAP commands seen (tag stripped; LOGIN's password replaced), for the test's checks. */
  commands(): string[];
  close(): Promise<void>;
};

export async function startMailServer(): Promise<MailServer> {
  const { key, cert } = selfSigned();
  const accounts = new Map<string, Account>(), received: { from: string; to: string[]; raw: string; user: string }[] = [], seen: string[] = [];
  let validitySeed = 1000;
  const folder = (a: Account, name: string) => a.folders.get(name.toUpperCase() === "INBOX" ? "INBOX" : name);
  const newFolder = (): Folder => ({ uidValidity: ++validitySeed, uidNext: 1, msgs: [], flags: [] });

  const imap = (sock: Socket | TLSSocket) => {
    sock.setEncoding("utf8");
    let buf = "", user: Account | null = null, sel: Folder | null = null, pending: { head: string; need: number; parts: string[] } | null = null;
    const send = (s: string) => { if (!sock.destroyed) sock.write(`${s}\r\n`); };
    send("* OK [CAPABILITY IMAP4rev1 LITERAL+ UIDPLUS SPECIAL-USE] stand-in ready");
    const run = (line: string) => {
      const sp = line.indexOf(" "), tag = line.slice(0, sp), rest = line.slice(sp + 1);
      const [first, ...args] = tokens(rest);
      let cmd = (first ?? "").toUpperCase();
      if (cmd === "UID") { cmd = `UID ${(args.shift() ?? "").toUpperCase()}`; }
      seen.push(cmd === "LOGIN" ? `LOGIN ${args[0]} ***` : `${cmd} ${args.join(" ")}`.trim());
      const ok = (t = `${cmd} completed`) => send(`${tag} OK ${t}`), no = (t: string) => send(`${tag} NO ${t}`), bad = (t: string) => send(`${tag} BAD ${t}`);
      switch (cmd) {
        case "CAPABILITY": send("* CAPABILITY IMAP4rev1 LITERAL+ UIDPLUS SPECIAL-USE"); return ok();
        case "NOOP": return ok();
        case "LOGOUT": send("* BYE logging out"); ok(); sock.end(); return;
        case "LOGIN": { const a = accounts.get(args[0] ?? ""); if (!a || a.password !== args[1]) return no("[AUTHENTICATIONFAILED] Invalid credentials (Failure)"); user = a; return ok("[CAPABILITY IMAP4rev1 LITERAL+ UIDPLUS SPECIAL-USE] LOGIN completed"); }
      }
      if (!user) return bad("log in first");
      switch (cmd) {
        case "LIST": case "LSUB": {
          // LIST "" "" asks only for the hierarchy delimiter (RFC 3501 §6.3.8); "*" and "%" name every folder here.
          const pattern = args[1] ?? "";
          if (pattern === "") send(`* ${cmd} (\\Noselect) "/" ""`);
          else for (const name of user.folders.keys()) if (pattern === "*" || pattern === "%" || pattern === name) send(`* ${cmd} (\\HasNoChildren${name === "Sent" ? " \\Sent" : ""}) "/" ${q(name)}`);
          return ok();
        }
        case "SELECT": case "EXAMINE": {
          const f = folder(user, args[0] ?? ""); if (!f) return no("no such mailbox");
          sel = f;
          send("* FLAGS (\\Seen \\Answered \\Flagged \\Deleted \\Draft)"); send(`* ${f.msgs.length} EXISTS`); send("* 0 RECENT");
          send(`* OK [UIDVALIDITY ${f.uidValidity}] UIDs valid`); send(`* OK [UIDNEXT ${f.uidNext}] next UID`);
          return ok(`[${cmd === "EXAMINE" ? "READ-ONLY" : "READ-WRITE"}] ${cmd} completed`);
        }
        case "STATUS": {
          const f = folder(user, args[0] ?? ""); if (!f) return no("no such mailbox");
          send(`* STATUS ${q(args[0])} (MESSAGES ${f.msgs.length} UIDNEXT ${f.uidNext} UIDVALIDITY ${f.uidValidity})`); return ok();
        }
        case "APPEND": {
          const f = folder(user, args[0] ?? ""); if (!f) return no("[TRYCREATE] no such mailbox");
          const raw = args.at(-1) ?? "", uid = f.uidNext++;
          f.msgs.push({ uid, raw, at: new Date() });
          return ok(`[APPENDUID ${f.uidValidity} ${uid}] APPEND completed`);
        }
        case "UID SEARCH": {
          if (!sel) return bad("select first");
          const f = sel, max = f.msgs.at(-1)?.uid ?? 0, up = args.map((x) => x.toUpperCase());
          let hits = f.msgs;
          const u = up.indexOf("UID"); if (u >= 0) hits = hits.filter((m) => inSet(args[u + 1] ?? "", m.uid, max));
          const h = up.indexOf("HEADER"); if (h >= 0) { const name = (args[h + 1] ?? "").toLowerCase(), val = (args[h + 2] ?? "").toLowerCase(); hits = hits.filter((m) => (headers(m.raw).get(name) ?? "").toLowerCase().includes(val)); }
          send(`* SEARCH${hits.map((m) => ` ${m.uid}`).join("")}`); return ok();
        }
        case "UID FETCH": {
          if (!sel) return bad("select first");
          const f = sel, max = f.msgs.at(-1)?.uid ?? 0, items = (args.slice(1).join(" ")).toUpperCase();
          f.msgs.forEach((m, i) => {
            if (!inSet(args[0] ?? "", m.uid, max)) return;
            const parts = [`UID ${m.uid}`];
            if (items.includes("FLAGS")) parts.push("FLAGS ()");
            if (items.includes("INTERNALDATE")) parts.push(`INTERNALDATE "${m.at.toUTCString()}"`);
            if (items.includes("RFC822.SIZE")) parts.push(`RFC822.SIZE ${Buffer.byteLength(m.raw)}`);
            if (items.includes("ENVELOPE")) parts.push(`ENVELOPE ${envelope(m.raw)}`);
            if (items.includes("BODYSTRUCTURE")) parts.push(`BODYSTRUCTURE ${bodyStructure(m.raw)}`);
            if (/BODY(\.PEEK)?\[1\]/.test(items)) parts.push(`BODY[1] ${literal(bodyOf(m.raw))}`);
            if (/BODY(\.PEEK)?\[\]/.test(items)) parts.push(`BODY[] ${literal(m.raw)}`);
            send(`* ${i + 1} FETCH (${parts.join(" ")})`);
          });
          return ok();
        }
        case "CLOSE": case "UNSELECT": sel = null; return ok();
        default: return bad(`unknown command ${cmd}`);
      }
    };
    sock.on("data", (chunk: string) => {
      buf += chunk;
      for (;;) {
        if (pending) {
          if (Buffer.byteLength(buf) < pending.need) return;
          // A literal: take exactly `need` bytes (byte-counted), then the rest of the command line follows.
          const b = Buffer.from(buf), lit = b.subarray(0, pending.need).toString("utf8");
          buf = b.subarray(pending.need).toString("utf8");
          pending.parts.push(`"${lit.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`);
          const nl = buf.indexOf("\r\n"); if (nl < 0) return;
          const tail = buf.slice(0, nl); buf = buf.slice(nl + 2);
          const m = /\{(\d+)(\+?)\}$/.exec(tail);
          if (m) { pending.parts.push(tail.slice(0, m.index)); pending.need = Number(m[1]); if (!m[2]) send("+ go ahead"); continue; }
          const line = pending.head + pending.parts.join("") + tail; pending = null; run(line); continue;
        }
        const nl = buf.indexOf("\r\n"); if (nl < 0) return;
        const line = buf.slice(0, nl); buf = buf.slice(nl + 2);
        const m = /\{(\d+)(\+?)\}$/.exec(line);
        if (m) { pending = { head: line.slice(0, m.index), need: Number(m[1]), parts: [] }; if (!m[2]) send("+ go ahead"); continue; }
        run(line);
      }
    });
    sock.on("error", () => undefined);
  };

  const smtp = (sock: TLSSocket) => {
    sock.setEncoding("utf8");
    let buf = "", authed: string | null = null, from = "", to: string[] = [], data: string[] | null = null, login: null | "user" | "pass" = null, loginUser = "";
    const send = (s: string) => { if (!sock.destroyed) sock.write(`${s}\r\n`); };
    send("220 stand-in ESMTP");
    const check = (u: string, p: string) => { const a = accounts.get(u); if (a && a.password === p) { authed = u; send("235 2.7.0 Authentication successful"); } else send("535 5.7.8 Authentication credentials invalid"); };
    sock.on("data", (chunk: string) => {
      buf += chunk;
      let nl;
      while ((nl = buf.indexOf("\r\n")) >= 0) {
        const line = buf.slice(0, nl); buf = buf.slice(nl + 2);
        if (data) { if (line === ".") { received.push({ from, to, raw: data.join("\r\n"), user: authed ?? "" }); data = null; send("250 2.0.0 queued"); } else data.push(line.startsWith("..") ? line.slice(1) : line); continue; }
        if (login === "user") { loginUser = Buffer.from(line, "base64").toString(); login = "pass"; send("334 UGFzc3dvcmQ6"); continue; }
        if (login === "pass") { login = null; check(loginUser, Buffer.from(line, "base64").toString()); continue; }
        const up = line.toUpperCase();
        if (up.startsWith("EHLO") || up.startsWith("HELO")) { send("250-stand-in"); send("250-AUTH PLAIN LOGIN"); send("250-8BITMIME"); send("250 SMTPUTF8"); }
        else if (up.startsWith("AUTH PLAIN")) { const p = Buffer.from(line.slice(11).trim(), "base64").toString().split("\u0000"); check(p[1] ?? "", p[2] ?? ""); }
        else if (up.startsWith("AUTH LOGIN")) { login = "user"; send("334 VXNlcm5hbWU6"); }
        else if (up.startsWith("MAIL FROM:")) { if (!authed) { send("530 5.7.0 Authentication required"); continue; } from = /<([^>]*)>/.exec(line)?.[1] ?? ""; to = []; send("250 2.1.0 OK"); }
        else if (up.startsWith("RCPT TO:")) { to.push(/<([^>]*)>/.exec(line)?.[1] ?? ""); send("250 2.1.5 OK"); }
        else if (up === "DATA") { data = []; send("354 go ahead"); }
        else if (up === "RSET") { from = ""; to = []; send("250 OK"); }
        else if (up === "NOOP") send("250 OK");
        else if (up === "QUIT") { send("221 bye"); sock.end(); }
        else send("502 5.5.2 not implemented");
      }
    });
    sock.on("error", () => undefined);
  };

  const servers: Server[] = [tlsServer({ key, cert }, imap), tlsServer({ key, cert }, smtp), netServer(imap)];
  const sockets = new Set<Socket>();
  for (const s of servers) s.on("connection", (c: Socket) => { sockets.add(c); c.on("close", () => sockets.delete(c)); });
  await Promise.all(servers.map((s) => new Promise<void>((r) => s.listen(0, "127.0.0.1", () => r()))));
  const port = (s: Server) => (s.address() as AddressInfo).port;
  const acct = (u: string) => { const a = accounts.get(u); if (!a) throw new Error(`no account ${u}`); return a; };
  return {
    imapPort: port(servers[0]!), smtpPort: port(servers[1]!), plainImapPort: port(servers[2]!), ca: cert,
    addAccount(u, p, opts = {}) { accounts.set(u, { password: p, folders: new Map([["INBOX", newFolder()], ...(opts.sent === false ? [] : [["Sent", newFolder()] as [string, Folder]])]) }); },
    setPassword(u, p) { acct(u).password = p; },
    deliver(u, raw, name = "INBOX") { const f = folder(acct(u), name)!, uid = f.uidNext++; f.msgs.push({ uid, raw: raw.replace(/\r?\n/g, "\r\n"), at: new Date() }); return uid; },
    folder: (u, name) => [...(folder(acct(u), name)?.msgs ?? [])],
    resetUidValidity(u, name = "INBOX") { const f = folder(acct(u), name)!; f.uidValidity = ++validitySeed; f.uidNext = 1; for (const m of f.msgs) m.uid = f.uidNext++; },
    smtpReceived: () => [...received],
    commands: () => [...seen],
    async close() { for (const c of sockets) c.destroy(); await Promise.all(servers.map((s) => new Promise<void>((r) => s.close(() => r())))); },
  };
}
