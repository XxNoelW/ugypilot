import { env } from "cloudflare:test";
import { describe, expect, it } from "vitest";
import type { Env } from "../src/env";
import { codeForResponse, isSixDigitCode, safeEqual, sha256Hex } from "../src/logic/secrets";
import { verifyTurnstile } from "../src/turnstile";
import { handleRequest } from "../src/routes";

const base = env as unknown as Env;

function call(path: string, init: RequestInit = {}, custom: Partial<Env> = {}) {
  const request = new Request("https://ugypilot.knoel99-morcik.workers.dev" + path, init);
  return handleRequest(request, { ...base, ...custom }, { waitUntil() {}, passThroughOnException() {} } as ExecutionContext);
}

describe("auth secrets", () => {
  it("returns a code only when DEV is exactly 1", () => {
    expect(codeForResponse("0", "123456")).toBeUndefined();
    expect(codeForResponse(undefined, "123456")).toBeUndefined();
    expect(codeForResponse("1", "123456")).toBe("123456");
    expect(isSixDigitCode("123456")).toBe(true);
    expect(isSixDigitCode("12345")).toBe(false);
  });

  it("compares hashes without treating the plaintext as the stored value", async () => {
    const hash = await sha256Hex("123456");
    expect(hash).not.toContain("123456");
    expect(safeEqual(hash, await sha256Hex("123456"))).toBe(true);
    expect(safeEqual(hash, await sha256Hex("654321"))).toBe(false);
  });
});

describe("sign-in", () => {
  it("says email is unavailable and does not leak a code when no provider is set", async () => {
    const res = await call("/api/auth/start", {
      method: "POST",
      body: JSON.stringify({ email: "a@example.com", age_confirmed: true }),
    }, { MOCK_EMAIL: "0", DEV: "0", EMAIL: undefined, EMAIL_HTTP_URL: undefined });
    expect(res.status).toBe(503);
    const body = await res.json() as { error: string; dev_code?: string };
    expect(body.error).toBe("email_unavailable");
    expect(body.dev_code).toBeUndefined();
    expect(JSON.stringify(body)).not.toMatch(/\d{6}/);
  });

  it("hides the code in production and reveals it only for DEV", async () => {
    const hidden = await call("/api/auth/start", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: "hidden@example.com", age_confirmed: true }),
    }, { DEV: "0", MOCK_EMAIL: "1" });
    const hiddenBody = await hidden.json() as { dev_code?: string };
    expect(hidden.status).toBe(200);
    expect(hiddenBody.dev_code).toBeUndefined();

    const shown = await call("/api/auth/start", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: "shown@example.com", age_confirmed: true }),
    }, { DEV: "1", MOCK_EMAIL: "1" });
    const shownBody = await shown.json() as { dev_code: string };
    expect(shownBody.dev_code).toMatch(/^\d{6}$/);
    const row = await base.DB.prepare("SELECT code_hash, subject FROM login_codes c, mail_log m WHERE c.email = ? AND m.to_email = c.email")
      .bind("shown@example.com").first<{ code_hash: string; subject: string }>();
    expect(row?.code_hash).not.toContain(shownBody.dev_code);
    expect(row?.subject).not.toContain(shownBody.dev_code);

    const bad = await call("/api/auth/verify", {
      method: "POST",
      body: JSON.stringify({ email: "shown@example.com", code: "000000" }),
    });
    expect(bad.status).toBe(400);

    const ok = await call("/api/auth/verify", {
      method: "POST",
      body: JSON.stringify({ email: "shown@example.com", code: shownBody.dev_code }),
    });
    expect(ok.status).toBe(200);
    const session = await ok.json() as { token: string; user: { email: string }; access: string };
    expect(session.user.email).toBe("shown@example.com");
    expect(session.access).toBe("none");
    expect(session.token).not.toBe(shownBody.dev_code);

    const again = await call("/api/auth/verify", {
      method: "POST",
      body: JSON.stringify({ email: "shown@example.com", code: shownBody.dev_code }),
    });
    expect(again.status).toBe(400);
  });

  it("requires the 18+ confirmation before creating an account", async () => {
    const res = await call("/api/auth/start", {
      method: "POST",
      body: JSON.stringify({ email: "young@example.com", age_confirmed: false }),
    }, { MOCK_EMAIL: "1" });
    expect(res.status).toBe(400);
    const body = await res.json() as { error: string };
    expect(body.error).toBe("age_required");
  });
});

describe("turnstile", () => {
  it("skips the check when no secret is set and rejects a missing token when it is", async () => {
    expect(await verifyTurnstile(undefined, undefined, "1.2.3.4", fetch)).toBe(true);
    expect(await verifyTurnstile("secret", "", "1.2.3.4", fetch)).toBe(false);
    const fake = (async () => new Response(JSON.stringify({ success: true }))) as typeof fetch;
    expect(await verifyTurnstile("secret", "x".repeat(20), "1.2.3.4", fake)).toBe(true);
  });
});
