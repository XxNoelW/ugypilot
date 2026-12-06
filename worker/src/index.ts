import type { Env } from "./env";
import { handleRequest } from "./routes";
import { runReminders } from "./reminders";

export default {
  fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    return handleRequest(request, env, ctx);
  },
  scheduled(_event: ScheduledController, env: Env, ctx: ExecutionContext): void {
    ctx.waitUntil(runReminders(env));
  },
};
