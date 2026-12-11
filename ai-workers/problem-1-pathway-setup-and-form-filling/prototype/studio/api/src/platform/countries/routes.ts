// SA1-COUNTRY (R1.84, R1.19): the countries under /api/system/countries (PF-4s's guard checks the keys; the activation is
// @SystemChange, its line written by the service in the change's transaction). No firm route.
import { Controller, Get, HttpCode, Inject, Param, Post, Req } from "@nestjs/common";
import { SystemChange, SystemKeys, systemStaffOf, type SystemStaffContext } from "../system-identity/keys.ts";
import type { CallLine } from "../system-identity/staff.ts";
import { NoFirmData } from "../audit/access/declare.ts";
import { COUNTRY_MANAGE, COUNTRY_VIEW, CountryService } from "./service.ts";

type R = { systemStaff?: SystemStaffContext; systemLine?: CallLine };
const lineOf = (r: R): CallLine => { if (!r.systemLine) throw new Error("SA1-COUNTRY: a change route without its guard line"); return r.systemLine; };

@Controller("api/system/countries")
export class CountriesController {
  constructor(@Inject(CountryService) private readonly countries: CountryService) {}

  @Get() @SystemKeys(COUNTRY_VIEW) @NoFirmData("ExpatReady's own country records, no firm's data")
  list(@Req() r: R) { return this.countries.list(systemStaffOf(r)); }

  @Get(":code") @SystemKeys(COUNTRY_VIEW) @NoFirmData("ExpatReady's own country record, no firm's data")
  one(@Param("code") code: string) { return this.countries.one(code); }

  @Post(":code/activate") @HttpCode(200) @SystemKeys(COUNTRY_MANAGE) @SystemChange() @NoFirmData("ExpatReady's own country record, no firm's data")
  activate(@Req() r: R, @Param("code") code: string) { return this.countries.activate(systemStaffOf(r), lineOf(r), code); }
}
