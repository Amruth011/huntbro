import { readFileSync } from "node:fs";
import { describe, test } from "node:test";
import { strict as assert } from "node:assert";
import { normalizeWarmth, getStoredTheme, getStoredWarmth, THEME_INIT_SCRIPT } from "./theme";

function cssToken(name: string): string {
  const css = readFileSync(new URL("../styles.css", import.meta.url), "utf8");
  const match = css.match(new RegExp(`--${name}:\\s*([^;]+);`));
  assert.ok(match, `--${name} is missing from styles.css`);
  return match[1].trim();
}

describe("appearance preferences", () => {
  test("warmth stays within the adjustable range", () => {
    assert.equal(normalizeWarmth(-20), 0);
    assert.equal(normalizeWarmth(150), 100);
    assert.equal(normalizeWarmth(51.6), 52);
    assert.equal(normalizeWarmth(Number.NaN), 0);
  });
  test("warmth tops out at 50% stronger than the previous ceiling", () => {
    assert.equal(cssToken("screen-warmth-strength"), "0.33");
    assert.equal(cssToken("screen-warmth"), "0");
  });
  test("defaults remain light and neutral without browser storage", () => {
    assert.equal(getStoredTheme(), "light");
    assert.equal(getStoredWarmth(), 0);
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
    assert.deepEqual(run("system", "0"), { dark: false, warmth: "0", colorScheme: "light" });
    assert.deepEqual(run("dark", "75"), { dark: true, warmth: "0.75", colorScheme: "dark" });
  });
});