import { env } from "cloudflare:test";
import sql from "../migrations/0001_init.sql?raw";
import type { Env } from "../src/env";

const db = (env as unknown as Env).DB;
const statements = sql
  .split(";")
  .map((part) => part.replace(/--[^\n]*/g, "").trim())
  .filter(Boolean);

for (const statement of statements) {
  await db.prepare(statement).run();
}
