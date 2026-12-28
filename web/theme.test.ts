import { expect, test } from "bun:test";
import { isDark } from "./theme.ts";

test("follows the system only when no theme is chosen", () => {
  expect(isDark("system", true)).toBe(true);
  expect(isDark("system", false)).toBe(false);
  expect(isDark("light", true)).toBe(false);
  expect(isDark("dark", false)).toBe(true);
});
