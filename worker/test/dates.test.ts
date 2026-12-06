import { describe, expect, it } from "vitest";
import {
  addDays,
  budapestToday,
  daysLeft,
  deriveDeadline,
  extractAmounts,
  reminderDates,
  urgency,
  weekContaining,
} from "../src/logic/dates";
import { buildCaseFromModels, parseModelJson } from "../src/logic/extract";

describe("deadlines", () => {
  const letter = "Tisztelt Ügyfelünk! A 2026. október havi számla 18 420 Ft összegű, befizetési határideje 2026. december 11.";

  it("reads Hungarian dates and amounts from the letter, not from a model", () => {
    const dates = deriveDeadline(letter, ["1999-01-01"]);
    expect(dates.due).toBe("2026-12-11");
    expect(dates.method).toBe("phrase");
    expect(dates.needsReview).toBe(true);
    const amounts = extractAmounts(letter);
    expect(amounts[0]).toMatchObject({ amount: 18420, currency: "HUF" });
  });

  it("adds an offset in code when the letter says within N days", () => {
    const text = "Kelt: 2026. december 4. A kifogás a kézbesítéstől számított 15 napon belül nyújtható be.";
    const dates = deriveDeadline(text, ["2026-12-04"]);
    expect(dates.due).toBe("2026-12-19");
    expect(dates.method).toBe("offset");
  });

  it("never keeps a model date that is not in the source", () => {
    const built = buildCaseFromModels("Rövid levél, dátum nélkül.", [
      parseModelJson('{"due_date":"2030-01-02","amount":99999,"summary":"x","title":"t"}'),
    ]);
    expect(built.due).toBeNull();
    expect(built.amount).toBeNull();
  });

  it("drops instructions and unknown JSON keys", () => {
    const parsed = parseModelJson('{"title":"Ok","action":"delete","tools":["send"],"summary":"hello"}');
    expect(parsed).toEqual({ title: "Ok", summary: "hello" });
  });

  it("classifies urgency the way the design specifies", () => {
    expect(urgency(0, false)).toBe("red");
    expect(urgency(3, false)).toBe("red");
    expect(urgency(-2, false)).toBe("red");
    expect(urgency(4, false)).toBe("amber");
    expect(urgency(10, false)).toBe("amber");
    expect(urgency(11, false)).toBe("green");
    expect(urgency(1, true)).toBe("none");
    expect(daysLeft("2026-12-08", "2026-12-06")).toBe(2);
  });

  it("builds reminder dates and the Sunday week from code", () => {
    expect(reminderDates("2026-12-11", [7, 3, 1, 0])).toEqual([
      { offset: 7, fireOn: "2026-12-04" },
      { offset: 3, fireOn: "2026-12-08" },
      { offset: 1, fireOn: "2026-12-10" },
      { offset: 0, fireOn: "2026-12-11" },
    ]);
    expect(weekContaining("2026-12-06")[0]).toBe("2026-12-06");
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
  });

  it("uses the cancellation deadline 30 days before renewal, not the renewal date", () => {
    const text = "A Példa Biztosító Zrt. tájékoztatja, hogy lakásbiztosítása 2027. január 15-én automatikusan megújul, az éves díj 64 800 Ft lesz. Ha nem kívánja megújítani, legkésőbb 30 nappal a fordulónap előtt írásban mondja fel.";
    const dates = deriveDeadline(text, ["2027-01-15"], "2026-12-06");
    expect(dates.due).toBe("2026-12-16");
    expect(dates.method).toBe("before");
    const built = buildCaseFromModels(text, [null, null], "2026-12-06");
    expect(built.due).toBe("2026-12-16");
    expect(built.sender).toBe("Példa Biztosító Zrt");
    expect(built.amount).toBe(64800);
  });

  it("counts days-within from the letter date, or from today when the letter has no date", () => {
    const fromLetter = deriveDeadline("Kelt: 2026. december 1. Válaszoljon 8 napon belül.", [], "2026-12-06");
    expect(fromLetter.due).toBe("2026-12-09");
    expect(fromLetter.method).toBe("offset");
    const fromToday = deriveDeadline("Kérjük, 8 napon belül jelezze vissza.", [], "2026-12-06");
    expect(fromToday.due).toBe("2026-12-14");
    expect(fromToday.method).toBe("offset");
  });

  it("formats today in Europe/Budapest", () => {
    expect(budapestToday(new Date("2026-12-06T22:30:00Z"))).toBe("2026-12-06");
    expect(budapestToday(new Date("2026-12-06T23:30:00Z"))).toBe("2026-12-07");
  });
});
