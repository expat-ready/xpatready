// AG18-PEOPLE point (2) (R1.35; AG-18-85; AG18-D13): what the front office's people import asks of the case side when a
// row is marked as a client. The person target (api/src/front-office/import-targets/person.ts) never writes case_client:
// the case side's adapter (api/src/case-clients/import-client.ts) makes the client (the firm's one counter, the person,
// the old number kept as "Old system number", the file owner), tells whether a case uses it, and removes the one a batch
// made. Every call runs in the import engine's row transaction (`Tx`), as the row's firm.
// This folder imports only zod and its own files (case-side contract v0.1 §1 rule 3).
export type ImportedClient = { id: string; clientCode: string; oldSystemNumber: string | null; fileOwner: string | null };
/** A file owner named by email: a staff id, or why not (a rule name): not on the firm's staff, deactivated, or a role
 *  with no case work. */
export type FileOwnerOf = { staffId: string } | { rule: "owner_not_found" | "owner_inactive" | "owner_not_case_staff" };
export interface ImportClientPort<Tx = unknown> {
  /** The firm's person client of this front-office person, if any. */
  clientOf(tx: Tx, firmId: string, foPersonId: string): Promise<ImportedClient | null>;
  /** Whether another client of the firm already carries this old number (compared whole, upper case). */
  oldNumberTaken(tx: Tx, firmId: string, oldSystemNumber: string): Promise<boolean>;
  /** The staff member a file-owner cell names (lower-case email), read in the firm. */
  fileOwnerOf(tx: Tx, firmId: string, email: string): Promise<FileOwnerOf>;
  /** Makes the person's client: the next client number from the firm's counter, PERSON, linked to the person, the old
   *  number and the file owner as given, marked with the batch; one audit line. Throws if the person is a client already. */
  make(tx: Tx, ctx: { firmId: string; actor: string; batchId: string }, a: { foPersonId: string; displayName: string; oldSystemNumber: string | null; fileOwner: string | null }): Promise<ImportedClient>;
  /** The client this batch made for the person, and whether it is in use: a case, a client note or a work location names
   *  it (then an undo keeps it). */
  ofBatch(tx: Tx, firmId: string, foPersonId: string, batchId: string): Promise<{ id: string; inUse: boolean } | null>;
  /** Removes the client this batch made for the person, if it is there; one audit line. Throws when it is in use. */
  removeOfBatch(tx: Tx, ctx: { firmId: string; actor: string; batchId: string }, foPersonId: string): Promise<void>;
}
