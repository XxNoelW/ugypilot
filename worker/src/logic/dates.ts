/** Calendar dates for ÜgyPilot. Deadlines are computed here, never by a model. */

export type Urgency = "red" | "amber" | "green" | "none";

export type FoundDate = { iso: string; index: number; raw: string };
export type FoundAmount = { amount: number; currency: string; raw: string; index: number };

export type Deadline = {
  due: string | null;
  needsReview: boolean;
  confidence: "hi" | "md" | "lo";
  method: "before" | "phrase" | "offset" | "single" | "latest" | "none";
};

const MONTHS: Record<string, number> = {
  januar: 1, jan: 1,
  februar: 2, feb: 2,
  marcius: 3, marc: 3, mar: 3,
  aprilis: 4, apr: 4,
  majus: 5, maj: 5,
  junius: 6, jun: 6,
  julius: 7, jul: 7,
  augusztus: 8, aug: 8,
  szeptember: 9, szept: 9, szep: 9,
  oktober: 10, okt: 10,
  november: 11, nov: 11,
  december: 12, dec: 12,
};

const MONTH_SRC =
  "január|jan|február|feb|március|márc|már|április|ápr|május|máj|június|jún|július|júl|augusztus|aug|szeptember|szept|október|okt|november|nov|december|dec";

export function fold(s: string): string {
  return s.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
}

export function budapestToday(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Budapest",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
  return parts;
}

export function isIsoDate(value: string | null | undefined): value is string {
  return !!value && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value + "T00:00:00Z"));
}

export function addDays(iso: string, days: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() + days);
  return dt.toISOString().slice(0, 10);
}

export function daysLeft(dueIso: string, todayIso: string): number {
  const due = Date.parse(dueIso + "T00:00:00Z");
  const today = Date.parse(todayIso + "T00:00:00Z");
  return Math.round((due - today) / 86_400_000);
}

/** Red: 3 days or fewer, including overdue. Amber: 4–10. Green: more than 10. Solved: none. */
export function urgency(days: number | null, solved: boolean): Urgency {
  if (solved) return "none";
  if (days == null || Number.isNaN(days)) return "none";
  if (days <= 3) return "red";
  if (days <= 10) return "amber";
  return "green";
}

export function usageMonth(todayIso: string): string {
  return todayIso.slice(0, 7);
}

export function weekContaining(todayIso: string): string[] {
  const [y, m, d] = todayIso.split("-").map(Number);
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  const start = addDays(todayIso, -dow);
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

export function reminderDates(dueIso: string, offsets: number[]): { offset: number; fireOn: string }[] {
  const clean = [...new Set(offsets.filter((n) => Number.isInteger(n) && n >= 0 && n <= 60))];
  return clean.map((offset) => ({ offset, fireOn: addDays(dueIso, -offset) }));
}

function iso(y: number, m: number, d: number): string | null {
  if (m < 1 || m > 12 || d < 1 || d > 31 || y < 1990 || y > 2100) return null;
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null;
  return dt.toISOString().slice(0, 10);
}

function monthNum(token: string): number | null {
  if (/^\d{1,2}$/.test(token)) {
    const n = Number(token);
    return n >= 1 && n <= 12 ? n : null;
  }
  return MONTHS[fold(token)] ?? null;
}

export function extractExplicitDates(text: string): FoundDate[] {
  const found: FoundDate[] = [];
  const push = (y: number, m: number, d: number, index: number, raw: string) => {
    const value = iso(y, m, d);
    if (!value) return;
    found.push({ iso: value, index, raw });
  };

  const ymd = new RegExp(`(\\d{4})[.\\-/]\\s*(${MONTH_SRC}|\\d{1,2})\\.?[.\\-/]?\\s*(\\d{1,2})\\.?`, "giu");
  for (const match of text.matchAll(ymd)) {
    const month = monthNum(match[2]);
    if (!month) continue;
    push(Number(match[1]), month, Number(match[3]), match.index ?? 0, match[0]);
  }

  const dmyNamed = new RegExp(`(\\d{1,2})\\.?\\s*(${MONTH_SRC})\\.?\\s*(\\d{4})`, "giu");
  for (const match of text.matchAll(dmyNamed)) {
    const month = monthNum(match[2]);
    if (!month) continue;
    push(Number(match[3]), month, Number(match[1]), match.index ?? 0, match[0]);
  }

  const mdyNamed = new RegExp(`(${MONTH_SRC})\\.?\\s*(\\d{1,2})\\.?,?\\s*(\\d{4})`, "giu");
  for (const match of text.matchAll(mdyNamed)) {
    const month = monthNum(match[1]);
    if (!month) continue;
    push(Number(match[3]), month, Number(match[2]), match.index ?? 0, match[0]);
  }

  for (const match of text.matchAll(/\b(\d{4})-(\d{2})-(\d{2})\b/g)) {
    push(Number(match[1]), Number(match[2]), Number(match[3]), match.index ?? 0, match[0]);
  }

  for (const match of text.matchAll(/\b(\d{1,2})\.(\d{1,2})\.(\d{4})\b/g)) {
    push(Number(match[3]), Number(match[2]), Number(match[1]), match.index ?? 0, match[0]);
  }

  const unique: FoundDate[] = [];
  for (const item of found.sort((a, b) => a.index - b.index)) {
    if (unique.some((u) => u.index === item.index || (u.iso === item.iso && Math.abs(u.index - item.index) < 4))) continue;
    unique.push(item);
  }
  return unique;
}

const PHRASE = /határidő|határideje|befizetési|fizetési határidő|esedékes|due date|\bdue\b|by the/iu;
const EVENT = /megújul|megujul|fordul|lejár|lejar|évfordul|evfordul|renew/iu;
const LETTER_DATE = /kelt|keltez|dátum|datum|kézbesít|kezbesit|kézhez|kezhez|\bdated\b/iu;

type Action = { due: string; method: Deadline["method"] };

function daysIn(match: RegExpMatchArray): number | null {
  const n = Number(match[1]);
  return n > 0 && n < 400 ? n : null;
}

/** "30 nappal a fordulónap előtt", "8 napon belül", "15 days before". */
export function deriveDeadline(text: string, modelDates: (string | null | undefined)[], todayIso?: string): Deadline {
  const dates = extractExplicitDates(text);
  let due: string | null = null;
  let method: Deadline["method"] = "none";
  let needsReview = false;
  let confidence: Deadline["confidence"] = "lo";

  const actions: Action[] = [];

  for (const match of text.matchAll(/(\d{1,3})\s*nappal(?:\s+\S+){0,8}?\s+el[oő]tt/giu)) {
    const days = daysIn(match);
    const anchor = days == null ? null : anchorBefore(text, dates, match.index ?? 0);
    if (days != null && anchor) actions.push({ due: addDays(anchor.iso, -days), method: "before" });
  }
  for (const match of text.matchAll(/(\d{1,3})\s+days?\s+before\b/gi)) {
    const days = daysIn(match);
    const anchor = days == null ? null : anchorBefore(text, dates, match.index ?? 0);
    if (days != null && anchor) actions.push({ due: addDays(anchor.iso, -days), method: "before" });
  }

  const phraseDate = dates.find((d) => PHRASE.test(text.slice(Math.max(0, d.index - 80), d.index)));
  if (phraseDate) actions.push({ due: phraseDate.iso, method: "phrase" });

  const within = [
    ...text.matchAll(/(\d{1,3})\s*nap(?:on|pal)?\s*bel[uü]l/giu),
    ...text.matchAll(/within\s+(\d{1,3})\s+days/gi),
  ].map(daysIn).filter((n): n is number => n != null);
  if (within.length) {
    const base = withinBase(text, dates, todayIso);
    if (base) {
      for (const days of within) actions.push({ due: addDays(base, days), method: "offset" });
      if (within.length > 1) needsReview = true;
    }
  }

  const before = actions.find((a) => a.method === "before");
  if (before) {
    due = before.due;
    method = "before";
    confidence = "hi";
    if (actions.some((a) => a.due !== before.due)) needsReview = true;
  } else if (actions.length) {
    const chosen = [...actions].sort((a, b) => a.due < b.due ? -1 : 1)[0];
    due = chosen.due;
    method = chosen.method;
    confidence = "hi";
    if (new Set(actions.map((a) => a.due)).size > 1) needsReview = true;
  } else if (dates.length === 1) {
    due = dates[0].iso;
    method = "single";
    confidence = "hi";
  } else if (dates.length > 1) {
    due = dates.map((d) => d.iso).sort().at(-1) ?? null;
    method = "latest";
    confidence = "md";
    needsReview = true;
  }

  const models = modelDates.filter(isIsoDate);
  if (models.length) {
    const uniqueModels = [...new Set(models)];
    if (uniqueModels.length > 1) needsReview = true;
    // A "before" action date is authoritative. Models often repeat the event date.
    if (due && method !== "before" && uniqueModels.some((d) => d !== due)) {
      needsReview = true;
      if (confidence === "hi") confidence = "md";
    }
    if (!due) needsReview = true;
  }

  return { due, needsReview, confidence, method };
}

function letterDate(text: string, dates: FoundDate[]): FoundDate | null {
  return dates.find((d) => LETTER_DATE.test(text.slice(Math.max(0, d.index - 40), d.index))) ?? null;
}

function withinBase(text: string, dates: FoundDate[], todayIso?: string): string | null {
  const letter = letterDate(text, dates);
  if (letter) return letter.iso;
  const plain = dates.filter((d) => !EVENT.test(text.slice(Math.max(0, d.index - 30), d.index + d.raw.length + 48)));
  if (plain.length === 1) return plain[0].iso;
  return todayIso ?? null;
}

function anchorBefore(text: string, dates: FoundDate[], phraseIndex: number): FoundDate | null {
  const eventish = dates.filter((d) => {
    const window = text.slice(Math.max(0, d.index - 30), d.index + d.raw.length + 48);
    return EVENT.test(window);
  });
  const pool = eventish.length ? eventish : dates.filter((d) => d.index < phraseIndex);
  if (!pool.length) return dates[0] ?? null;
  return [...pool].sort((a, b) => Math.abs(a.index - phraseIndex) - Math.abs(b.index - phraseIndex))[0];
}

function parseHuNumber(raw: string): number | null {
  const t = raw.replace(/[\s\u00a0]/g, "");
  if (/^\d{1,3}(\.\d{3})+$/.test(t)) return Number(t.replace(/\./g, ""));
  if (/^\d{1,3}(\s\d{3})+$/.test(raw.trim())) return Number(raw.replace(/\s/g, ""));
  if (/^\d{1,3}(,\d{3})+$/.test(t)) return Number(t.replace(/,/g, ""));
  if (/^\d+(,\d{1,2})$/.test(t)) return Number(t.replace(",", "."));
  if (/^\d+(\.\d{1,2})$/.test(t) && !/^\d{1,3}(\.\d{3})+$/.test(t)) return Number(t);
  if (/^\d+$/.test(t)) return Number(t);
  return null;
}

export function extractAmounts(text: string): FoundAmount[] {
  const found: FoundAmount[] = [];
  const re = /(\d{1,3}(?:[ \u00a0.]\d{3})+|\d+)(?:[,.]\d{1,2})?\s*(Ft|HUF|forint(?:ot)?)\b/giu;
  for (const match of text.matchAll(re)) {
    const amount = parseHuNumber(match[1]);
    if (amount == null || amount < 0) continue;
    const word = fold(match[2]);
    const currency = word.startsWith("forint") || word === "ft" || word === "huf" ? "HUF" : "HUF";
    found.push({ amount, currency, raw: match[0], index: match.index ?? 0 });
  }
  for (const match of text.matchAll(/\$\s*(\d+(?:[.,]\d{1,2})?)/g)) {
    const amount = Number(match[1].replace(",", "."));
    if (!Number.isFinite(amount)) continue;
    found.push({ amount, currency: "USD", raw: match[0], index: match.index ?? 0 });
  }
  return found;
}

/** The amount nearest a money word, else the first amount. Model amounts count only when the same number is in the text. */
export function pickAmount(text: string, modelAmounts: (number | null | undefined)[]): {
  amount: number | null;
  currency: string | null;
  needsReview: boolean;
  confidence: "hi" | "md" | "lo";
  raw: string | null;
} {
  const found = extractAmounts(text);
  const models = modelAmounts.filter((n): n is number => typeof n === "number" && Number.isFinite(n));
  const groundedModels = models.filter((n) => found.some((f) => Math.abs(f.amount - n) < 0.001));
  if (!found.length) {
    return { amount: null, currency: null, needsReview: models.length > 0, confidence: "lo", raw: null };
  }
  const phrase = /összeg|fizetendő|fizetendo|tartozás|tartozas|számla|szamla|kaució|kaucio|levon/iu;
  let chosen = found[0];
  for (const item of found) {
    const before = text.slice(Math.max(0, item.index - 40), item.index);
    if (phrase.test(before)) {
      chosen = item;
      break;
    }
  }
  const distinct = [...new Set(found.map((f) => f.amount))];
  const modelSet = [...new Set(groundedModels)];
  const needsReview = distinct.length > 1 || modelSet.length > 1 || (models.length > 0 && groundedModels.length === 0) ||
    (modelSet.length === 1 && Math.abs(modelSet[0] - chosen.amount) > 0.001);
  return {
    amount: chosen.amount,
    currency: chosen.currency,
    needsReview,
    confidence: needsReview ? "md" : "hi",
    raw: chosen.raw,
  };
}

export function quoteInSource(quote: string, source: string): boolean {
  const norm = (s: string) => s.replace(/\s+/g, " ").trim().toLowerCase();
  const q = norm(quote);
  return q.length >= 4 && norm(source).includes(q);
}

const HIGH_RISK = [
  "fizetesi meghagyas",
  "birosag",
  "bunteto",
  "adoellenorzes",
  "adoellenor",
  "kilakoltat",
  "vegrehajtas",
  "vadirat",
  "court order",
  "criminal",
  "eviction",
  "tax audit",
  "payment order",
];

export function textIsHighRisk(text: string): boolean {
  const f = fold(text);
  return HIGH_RISK.some((k) => f.includes(k));
}

export function ifIgnoredQuote(text: string): string | null {
  const match = text.match(/ellenkező esetben[^.]{0,180}\./iu) || text.match(/\botherwise\b[^.]{0,180}\./iu);
  if (!match) return null;
  const quote = match[0].trim();
  return quoteInSource(quote, text) ? quote : null;
}
