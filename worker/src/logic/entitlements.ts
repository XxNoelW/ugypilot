/** Membership is read from an entitlements row. Nothing in the app can grant it. */

export type Access = "none" | "full" | "cancelled" | "readonly";

export type EntitlementRow = {
  status: string | null;
  period_end: string | null;
} | null;

export function periodIsFuture(periodEnd: string | null, now: Date): boolean {
  if (!periodEnd) return false;
  const end = Date.parse(periodEnd);
  if (Number.isNaN(end)) return false;
  return end > now.getTime();
}

/**
 * | status            | period_end   | access     |
 * | no row / none     | n/a          | none       |
 * | active            | future/empty | full       |
 * | active            | past         | readonly   |
 * | cancelled         | future       | cancelled  |
 * | cancelled/expired | past         | readonly   |
 * | expired           | any          | readonly   |
 */
export function accessFor(row: EntitlementRow, now: Date = new Date()): Access {
  if (!row || !row.status || row.status === "none") return "none";
  const status = row.status.toLowerCase();
  const future = periodIsFuture(row.period_end, now);
  const openEnded = !row.period_end;
  if (status === "active") {
    if (openEnded || future) return "full";
    return "readonly";
  }
  if (status === "cancelled") {
    return future ? "cancelled" : "readonly";
  }
  if (status === "expired") return "readonly";
  return "none";
}

export function canRead(access: Access): boolean {
  return access === "full" || access === "cancelled" || access === "readonly";
}

export function canWrite(access: Access): boolean {
  return access === "full" || access === "cancelled";
}
