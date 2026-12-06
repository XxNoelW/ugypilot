import type { Env } from "./env";
import { randomToken } from "./logic/secrets";

export type Outbound = { to: string; subject: string; text: string };

function mime(from: string, msg: Outbound): string {
  const subject = `=?UTF-8?B?${btoa(unescape(encodeURIComponent(msg.subject)))}?=`;
  return [
    `From: ÜgyPilot <${from}>`,
    `To: ${msg.to}`,
    `Subject: ${subject}`,
    "MIME-Version: 1.0",
    "Content-Type: text/plain; charset=utf-8",
    "Content-Transfer-Encoding: 8bit",
    "",
    msg.text,
  ].join("\r\n");
}

/** True when some provider is configured. Mock counts only in tests. */
export function emailConfigured(env: Env): boolean {
  return env.MOCK_EMAIL === "1" || !!env.EMAIL || !!env.EMAIL_HTTP_URL;
}

/**
 * Sends mail. The plaintext (which may contain a sign-in code) is never written to mail_log.
 * Returns "unavailable" when no provider is configured.
 */
export async function deliver(env: Env, msg: Outbound): Promise<"sent" | "unavailable" | "failed"> {
  if (env.MOCK_EMAIL === "1") {
    await env.DB.prepare("INSERT INTO mail_log (id, to_email, subject, created_at) VALUES (?, ?, ?, ?)")
      .bind(crypto.randomUUID(), msg.to, msg.subject, new Date().toISOString())
      .run();
    return "sent";
  }
  const from = env.EMAIL_FROM || "noreply@ugypilot.app";
  try {
    if (env.EMAIL && typeof env.EMAIL.send === "function") {
      const { EmailMessage } = await import("cloudflare:email");
      await env.EMAIL.send(new EmailMessage(from, msg.to, mime(from, msg)));
      await logMeta(env, msg);
      return "sent";
    }
    if (env.EMAIL_HTTP_URL) {
      const headers: Record<string, string> = { "content-type": "application/json" };
      if (env.EMAIL_HTTP_TOKEN) headers.authorization = `Bearer ${env.EMAIL_HTTP_TOKEN}`;
      const res = await fetch(env.EMAIL_HTTP_URL, {
        method: "POST",
        headers,
        body: JSON.stringify({ from, to: msg.to, subject: msg.subject, text: msg.text }),
      });
      if (!res.ok) return "failed";
      await logMeta(env, msg);
      return "sent";
    }
  } catch {
    return "failed";
  }
  return "unavailable";
}

async function logMeta(env: Env, msg: Outbound): Promise<void> {
  await env.DB.prepare("INSERT INTO mail_log (id, to_email, subject, created_at) VALUES (?, ?, ?, ?)")
    .bind(crypto.randomUUID(), msg.to, msg.subject, new Date().toISOString())
    .run();
}

export function signInMail(email: string, code: string, link: string, locale: string): Outbound {
  if (locale === "en") {
    return {
      to: email,
      subject: "Your ÜgyPilot sign-in code",
      text: `Your sign-in code is ${code}. It expires in 15 minutes and works once.\n\nOr open this link:\n${link}\n\nIf you did not ask for this, ignore the message.`,
    };
  }
  return {
    to: email,
    subject: "Az ÜgyPilot belépési kódod",
    text: `A belépési kódod: ${code}. 15 percig érvényes, és csak egyszer használható.\n\nVagy nyisd meg ezt a linket:\n${link}\n\nHa nem te kérted, hagyd figyelmen kívül.`,
  };
}

export function newId(): string {
  return crypto.randomUUID();
}

export { randomToken };
