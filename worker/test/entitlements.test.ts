import { describe, expect, it } from "vitest";
import { accessFor, canRead, canWrite } from "../src/logic/entitlements";

const now = new Date("2026-12-06T12:00:00Z");
const future = "2026-12-31T23:59:59.000Z";
const past = "2026-11-01T00:00:00.000Z";

describe("entitlements", () => {
  it("follows the status and period_end table", () => {
    expect(accessFor(null, now)).toBe("none");
    expect(accessFor({ status: "none", period_end: future }, now)).toBe("none");
    expect(accessFor({ status: "active", period_end: future }, now)).toBe("full");
    expect(accessFor({ status: "active", period_end: null }, now)).toBe("full");
    expect(accessFor({ status: "active", period_end: past }, now)).toBe("readonly");
    expect(accessFor({ status: "cancelled", period_end: future }, now)).toBe("cancelled");
    expect(accessFor({ status: "cancelled", period_end: past }, now)).toBe("readonly");
    expect(accessFor({ status: "expired", period_end: future }, now)).toBe("readonly");
    expect(accessFor({ status: "expired", period_end: past }, now)).toBe("readonly");
  });

  it("lets cancelled members write until period_end, then only read", () => {
    expect(canWrite("full")).toBe(true);
    expect(canWrite("cancelled")).toBe(true);
    expect(canWrite("readonly")).toBe(false);
    expect(canWrite("none")).toBe(false);
    expect(canRead("readonly")).toBe(true);
    expect(canRead("none")).toBe(false);
  });
});
