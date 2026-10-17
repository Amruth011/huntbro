import { describe, expect, test } from "bun:test";
import { normalizeWarmth, getStoredTheme, getStoredWarmth, THEME_INIT_SCRIPT } from "./theme";

describe("appearance preferences", () => {
  test("warmth stays within the adjustable range", () => {
    expect(normalizeWarmth(-20)).toBe(0);
    expect(normalizeWarmth(150)).toBe(100);
    expect(normalizeWarmth(51.6)).toBe(52);
    expect(normalizeWarmth(Number.NaN)).toBe(0);
  });
  test("defaults remain light and neutral without browser storage", () => {
    expect(getStoredTheme()).toBe("light");
    expect(getStoredWarmth()).toBe(0);
  });
  test("startup restores warmth and migrates System to Light", () => {
    const run = (theme: string, warmth: string) => {
      const result = { dark: false, warmth: "", colorScheme: "" };
      const root = {
        classList: { toggle: (_: string, dark: boolean) => { result.dark = dark; } },
        style: { setProperty: (_: string, value: string) => { result.warmth = value; }, colorScheme: "" },
      };
      new Function("localStorage", "document", THEME_INIT_SCRIPT)(
        { getItem: (key: string) => key === "huntbro-theme" ? theme : warmth },
        { documentElement: root },
      );
      result.colorScheme = root.style.colorScheme;
      return result;
    };
    expect(run("system", "0")).toEqual({ dark: false, warmth: "0", colorScheme: "light" });
    expect(run("dark", "75")).toEqual({ dark: true, warmth: "0.75", colorScheme: "dark" });
  });
});