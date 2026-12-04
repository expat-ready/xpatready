// PF-29b (R1.75 part p1): the task routes behind PF-4's guard. Each declares its least key (view.own, all six starter roles;
// :create to add; :bulk for bulk); the service checks the rest per task (BR-8). A task the person may not read is 404 (PF-3).
import { Body, Controller, Get, Headers, HttpCode, Inject, Param, Patch, Post, Query, Req, Res } from "@nestjs/common";
import { IDEMPOTENCY_HEADER, readIdempotencyKey } from "../idempotency.ts";
import { PermissionKeys, staffOf, type StaffContext } from "../identity/keys.ts";
import { Tasks, KEY, parse, CreateTask, REPEATED } from "./service.ts";
import { TaskQueries } from "./queries.ts";
import { TaskBulk } from "./bulk.ts";

type R = { platform?: StaffContext };

@Controller("api/platform/tasks")
export class TasksController {
  constructor(@Inject(Tasks) private readonly tasks: Tasks, @Inject(TaskQueries) private readonly queues: TaskQueries, @Inject(TaskBulk) private readonly bulkOps: TaskBulk) {}
  // PF-29c: the queues and bulk, declared before `:id` so "mine" is never read as a task id (p1 review).
  @Get("mine") @PermissionKeys(KEY.own)
  mine(@Req() r: R, @Query() q: unknown) { return this.queues.mine(staffOf(r), q); }
  @Get("unassigned") @PermissionKeys(KEY.own)
  unassigned(@Req() r: R, @Query() q: unknown) { return this.queues.unassigned(staffOf(r), q); }
  @Get("home") @PermissionKeys(KEY.own)
  home(@Req() r: R) { return this.queues.home(staffOf(r)); }
  @Get("badge") @PermissionKeys(KEY.own)
  badge(@Req() r: R) { return this.queues.badge(staffOf(r)); }
  @Get("on") @PermissionKeys(KEY.own)
  on(@Req() r: R, @Query() q: unknown) { return this.queues.on(staffOf(r), q); }
  @Get("people") @PermissionKeys(KEY.assign)
  people(@Req() r: R) { return this.queues.people(staffOf(r)); }
  @Post("bulk") @HttpCode(200) @PermissionKeys(KEY.bulk)
  bulk(@Req() r: R, @Body() b: unknown) { return this.bulkOps.run(staffOf(r), b); }
  /** PF-29c part 2c: an optional Idempotency-Key; a repeat answers the first task with 200 (201 when new). The body's field
   *  errors (422) come before a malformed key's 400, as the complaints door (PF-28 part 2b). */
  @Post() @PermissionKeys(KEY.create)
  async create(@Req() r: R, @Body() b: unknown, @Headers(IDEMPOTENCY_HEADER) k: unknown, @Res({ passthrough: true }) res: { status(code: number): unknown }) {
    parse(CreateTask, b);
    const key = k === undefined ? undefined : readIdempotencyKey(k, "Send one Idempotency-Key value (1 to 255 visible characters), or no header at all.");
    const out = await this.tasks.create(staffOf(r), b, key);
    if (out[REPEATED]) res.status(200);
    return out;
  }
  @Get(":id") @PermissionKeys(KEY.own)
  get(@Req() r: R, @Param("id") id: string) { return this.tasks.get(staffOf(r), id); }
  @Patch(":id") @PermissionKeys(KEY.own)
  edit(@Req() r: R, @Param("id") id: string, @Body() b: unknown) { return this.tasks.edit(staffOf(r), id, b); }
  @Post(":id/assign") @HttpCode(200) @PermissionKeys(KEY.own)
  assign(@Req() r: R, @Param("id") id: string, @Body() b: unknown) { return this.tasks.assign(staffOf(r), id, b); }
  @Post(":id/take") @HttpCode(200) @PermissionKeys(KEY.own)
  take(@Req() r: R, @Param("id") id: string) { return this.tasks.take(staffOf(r), id); }
  @Post(":id/complete") @HttpCode(200) @PermissionKeys(KEY.own)
  complete(@Req() r: R, @Param("id") id: string, @Body() b: unknown) { return this.tasks.complete(staffOf(r), id, b); }
  @Post(":id/reopen") @HttpCode(200) @PermissionKeys(KEY.own)
  reopen(@Req() r: R, @Param("id") id: string, @Body() b: unknown) { return this.tasks.reopen(staffOf(r), id, b); }
  @Post(":id/cancel") @HttpCode(200) @PermissionKeys(KEY.own)
  cancel(@Req() r: R, @Param("id") id: string, @Body() b: unknown) { return this.tasks.cancel(staffOf(r), id, b); }
}
