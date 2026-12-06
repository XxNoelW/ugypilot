import { env } from "cloudflare:test";
import { describe, expect, it } from "vitest";
import type { Env } from "../src/env";
import { handleRequest } from "../src/routes";

const base = env as unknown as Env;
const LETTER = "A Példa Biztosító Zrt. tájékoztatja, hogy lakásbiztosítása 2027. január 15-én automatikusan megújul, az éves díj 64 800 Ft lesz. Ha nem kívánja megújítani, legkésőbb 30 nappal a fordulónap előtt írásban mondja fel.";

function call(path: string, init: RequestInit = {}, custom: Partial<Env> = {}, token?: string) {
  const headers = new Headers(init.headers);
  if (token) headers.set("authorization", `Bearer ${token}`);
  return handleRequest(new Request("https://ugypilot.knoel99-morcik.workers.dev" + path, { ...init, headers }), { ...base, ...custom }, {} as ExecutionContext);
}

async function guest(ip: string, mode = "1") {
  const res = await call("/api/auth/guest", {
    method: "POST",
    headers: { "CF-Connecting-IP": ip },
    body: "{}",
  }, { TEST_MODE: mode });
  const body = await res.json() as { token: string; user: { id: string; email: string; ai_disclosed_at: string | null }; access: string; error?: string };
  return { res, body };
}

describe("test mode guest", () => {
  it("is invisible unless TEST_MODE is 1", async () => {
    const off = await guest("203.0.113.10", "0");
    expect(off.res.status).toBe(404);
    expect(off.body.error).toBe("not_found");
    const row = await base.DB.prepare("SELECT count(*) AS n FROM users WHERE email LIKE '%@test.local'").first<{ n: number }>();
    expect(row?.n ?? 0).toBe(0);
  });

  it("walks briefing, analyse, vault, ask, draft, export and delete on a private guest", async () => {
    const a = await guest("203.0.113.21");
    const b = await guest("203.0.113.22");
    expect(a.res.status).toBe(200);
    expect(b.res.status).toBe(200);
    expect(a.body.access).toBe("full");
    expect(a.body.user.email).toMatch(/^guest-[0-9a-f]+@test\.local$/);
    expect(a.body.user.email).not.toBe(b.body.user.email);
    expect(a.body.user.ai_disclosed_at).toBeTruthy();

    const me = await call("/api/me", {}, { TEST_MODE: "1" }, a.body.token);
    expect(me.status).toBe(200);
    const meBody = await me.json() as { access: string; caps: { analysesHard: number } };
    expect(meBody.access).toBe("full");
    expect(meBody.caps.analysesHard).toBeGreaterThan(0);

    const briefing = await call("/api/briefing?lang=hu", {}, { TEST_MODE: "1" }, a.body.token);
    expect(briefing.status).toBe(200);
    const brief = await briefing.json() as { total: number; urgent: unknown[] };
    expect(brief.total).toBe(0);
    expect(brief.urgent).toEqual([]);

    const analysed = await call("/api/analyze", {
      method: "POST",
      body: JSON.stringify({ text: LETTER, kind: "letter" }),
    }, { TEST_MODE: "1" }, a.body.token);
    expect(analysed.status).toBe(200);
    const created = await analysed.json() as { id: string; due_at: string; amount: number; sender: string; summary: string };
    expect(created.due_at).toBe("2026-12-16");
    expect(created.amount).toBe(64800);
    expect(created.sender).toContain("Példa Biztosító");
    expect(created.summary).not.toContain("A levelet beolvastuk");

    const detail = await call("/api/cases/" + created.id, {}, { TEST_MODE: "1" }, a.body.token);
    const detailBody = await detail.json() as { drafts: { id: string; body: string; ai_generated: number }[]; document: { text: string } };
    expect(detailBody.drafts.length).toBeGreaterThan(0);
    expect(detailBody.drafts[0].ai_generated).toBe(1);
    expect(detailBody.drafts[0].body.length).toBeGreaterThan(20);
    expect(detailBody.document.text).toContain("64 800");

    const vault = await call("/api/vault", {}, { TEST_MODE: "1" }, a.body.token);
    const vaultBody = await vault.json() as { documents: { case_id: string; filename: string }[] };
    expect(vaultBody.documents.some((doc) => doc.case_id === created.id)).toBe(true);

    const form = new FormData();
    form.set("file", new File(["Garanciajegy. Lejárat: 2027. október 14. Összeg 12 000 Ft."], "jegy.txt", { type: "text/plain" }));
    form.set("kind", "warranty");
    const uploaded = await call("/api/vault", { method: "POST", body: form }, { TEST_MODE: "1", FILES: undefined }, a.body.token);
    expect(uploaded.status).toBe(200);

    const asked = await call("/api/ask", {
      method: "POST",
      body: JSON.stringify({ question: "Ki a feladó, és mit kell tennem?" }),
    }, { TEST_MODE: "1" }, a.body.token);
    expect(asked.status).toBe(200);
    const answer = await asked.json() as { answer: string; ai: boolean; citations: { case_id: string }[] };
    expect(answer.ai).toBe(true);
    expect(answer.answer.length).toBeGreaterThan(10);
    expect(answer.citations.some((c) => c.case_id === created.id)).toBe(true);

    const redraft = await call("/api/cases/" + created.id + "/draft", {
      method: "POST",
      body: JSON.stringify({ tone: "firm" }),
    }, { TEST_MODE: "1" }, a.body.token);
    expect(redraft.status).toBe(200);
    const draftBody = await redraft.json() as { draft: { body: string; tone: string }; ai: boolean };
    expect(draftBody.ai).toBe(true);
    expect(draftBody.draft.tone).toBe("firm");
    expect(draftBody.draft.body.length).toBeGreaterThan(10);

    const sent = await call("/api/cases/" + created.id + "/sent", { method: "POST" }, { TEST_MODE: "1" }, a.body.token);
    expect(sent.status).toBe(200);

    const exported = await call("/api/export", {}, { TEST_MODE: "1" }, a.body.token);
    expect(exported.status).toBe(200);
    const dump = await exported.json() as { cases: { id: string }[]; drafts: { case_id: string }[] };
    expect(dump.cases.some((c) => c.id === created.id)).toBe(true);
    expect(dump.drafts.some((d) => d.case_id === created.id)).toBe(true);

    const other = await call("/api/cases", {}, { TEST_MODE: "1" }, b.body.token);
    const otherBody = await other.json() as { cases: unknown[] };
    expect(otherBody.cases).toEqual([]);

    await base.DB.prepare("UPDATE usage SET analyses = 300 WHERE user_id = ?").bind(a.body.user.id).run();
    const capped = await call("/api/analyze", {
      method: "POST",
      body: JSON.stringify({ text: LETTER }),
    }, { TEST_MODE: "1" }, a.body.token);
    expect(capped.status).toBe(429);

    const removed = await call("/api/account", {
      method: "DELETE",
      body: JSON.stringify({ confirm: "TÖRLÉS" }),
    }, { TEST_MODE: "1" }, a.body.token);
    expect(removed.status).toBe(200);
    const gone = await call("/api/me", {}, { TEST_MODE: "1" }, a.body.token);
    expect(gone.status).toBe(401);
    const still = await call("/api/me", {}, { TEST_MODE: "1" }, b.body.token);
    expect(still.status).toBe(200);
  });
});
