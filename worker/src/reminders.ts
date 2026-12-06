import type { Env } from "./env";
import { deliver } from "./email";
import { accessFor } from "./logic/entitlements";
import { budapestToday } from "./logic/dates";

/** Sends email reminders whose fire date is today or earlier. Push is stored and not sent (no VAPID keys yet). */
export async function runReminders(env: Env, now = new Date()): Promise<number> {
  const today = budapestToday(now);
  const rows = await env.DB.prepare(
    `SELECT r.id, r.user_id, r.case_id, r.offset_days, r.channel, u.email, u.locale, c.title, c.due_at, e.status, e.period_end
     FROM reminders r
     JOIN users u ON u.id = r.user_id
     LEFT JOIN cases c ON c.id = r.case_id
     LEFT JOIN entitlements e ON e.user_id = r.user_id
     LEFT JOIN prefs p ON p.user_id = r.user_id
     WHERE r.sent_at IS NULL AND r.fire_on <= ? AND r.channel = 'email'
       AND COALESCE(p.email_reminders, 1) = 1
     LIMIT 50`,
  ).bind(today).all<{
    id: string; user_id: string; email: string; locale: string; title: string | null; due_at: string | null;
    status: string | null; period_end: string | null; offset_days: number;
  }>();

  let sent = 0;
  for (const row of rows.results ?? []) {
    const access = accessFor(row.status ? { status: row.status, period_end: row.period_end } : null, now);
    if (access !== "full" && access !== "cancelled") {
      continue;
    }
    const title = row.title || (row.locale === "en" ? "A case" : "Egy ügy");
    const text = row.locale === "en"
      ? `Reminder: “${title}” is due ${row.due_at ?? "soon"} (${row.offset_days} day offset). Open ÜgyPilot to review it. This date was calculated by code. Nothing is sent for you.`
      : `Emlékeztető: „${title}” határideje ${row.due_at ?? "hamarosan"} (${row.offset_days} napos jelzés). Nyisd meg az ÜgyPilotot, és nézd át. A dátumot kód számolta. Semmit nem küldünk el helyetted.`;
    const result = await deliver(env, {
      to: row.email,
      subject: row.locale === "en" ? `ÜgyPilot reminder: ${title}` : `ÜgyPilot emlékeztető: ${title}`,
      text,
    });
    if (result === "sent") {
      await env.DB.prepare("UPDATE reminders SET sent_at = ? WHERE id = ?").bind(new Date().toISOString(), row.id).run();
      sent += 1;
    }
  }
  return sent;
}
