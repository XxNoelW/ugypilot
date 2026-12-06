import { env } from "cloudflare:test";
import sql1 from "../migrations/0001_init.sql?raw";
import sql2 from "../migrations/0002_document_chunks.sql?raw";
import type { Env } from "../src/env";

const db = (env as unknown as Env).DB;
const statements = `${sql1}\n${sql2}`
  .split(";")
  .map((part) => part.replace(/--[^\n]*/g, "").trim())
  .filter(Boolean);

for (const statement of statements) {
  await db.prepare(statement).run();
}
