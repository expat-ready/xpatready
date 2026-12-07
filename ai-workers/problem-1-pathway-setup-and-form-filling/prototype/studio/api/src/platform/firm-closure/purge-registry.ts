// PF-11c part 2: FirmPurgePort's real registry, one per process (the purge step reads it). Modules register their purger at
// start-up, in their feature's provider; rules 1 and 2 of ports/firm-purge.ts (registerPurger), proven by its contract.
import { Injectable } from "@nestjs/common";
import type { Prisma } from "@prisma/client";
import { registerPurger, type FirmPurgePort, type FirmPurger } from "../../../../ports/firm-purge.ts";

type Tx = Prisma.TransactionClient;

@Injectable()
export class FirmPurgeRegistry implements FirmPurgePort<Tx> {
  private readonly list: FirmPurger<Tx>[] = [];
  register(purger: FirmPurger<Tx>): void { registerPurger(this.list, purger); }
  purgers(): ReadonlyArray<FirmPurger<Tx>> { return [...this.list]; }
}
