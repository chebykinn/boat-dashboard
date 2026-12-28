import { describe, expect, test } from "bun:test";
import { HOUR_MS } from "../shared/history.ts";
import { hourAt, hourRate, uptimePath, uptimeTicks } from "./timeline.ts";

const FROM = Date.parse("2026-11-06T07:00:00Z");
const hour = (index: number, dollars = 0.036) => ({ start: FROM + index * HOUR_MS, dollars, upMs: HOUR_MS });

describe("hourRate", () => {
  test("scales the hour still open by the part that was read", () => {
    expect(hourRate(hour(0), FROM + 2 * HOUR_MS)).toBeCloseTo(0.036);
    expect(hourRate(hour(1, 0.018), FROM + 1.5 * HOUR_MS)).toBeCloseTo(0.036);
  });
});

describe("uptimePath", () => {
  test("draws a step per billed hour and leaves the hours it was down empty", () => {
    expect(uptimePath([hour(0), hour(3, 0.018)], FROM, FROM + 4 * HOUR_MS, 0.036)).toBe("M0.00000 1V0.0000H0.25000V1ZM0.75000 1V0.5000H1.00000V1Z");
  });
});

describe("hourAt", () => {
  test("finds the hour under the pointer and stays inside the window", () => {
    const until = FROM + 3.5 * HOUR_MS;
    expect(hourAt(0, FROM, until)).toBe(FROM);
    expect(hourAt(0.5, FROM, until)).toBe(FROM + HOUR_MS);
    expect(hourAt(1, FROM, until)).toBe(FROM + 3 * HOUR_MS);
    expect(hourAt(-1, FROM, until)).toBe(FROM);
  });
});

describe("uptimeTicks", () => {
  test("marks hours in a short window and days in a week", () => {
    expect(uptimeTicks(FROM, FROM + 6 * HOUR_MS)).toHaveLength(6);
    expect(uptimeTicks(FROM, FROM + 168 * HOUR_MS)).toHaveLength(7);
  });
});
