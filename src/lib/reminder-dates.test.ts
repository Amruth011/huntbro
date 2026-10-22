import { describe, test } from "node:test";
import { strict as assert } from "node:assert";
import {
  IST_OFFSET_MS,
  addDays,
  localDateKey,
  localDayRangeUtc,
} from "./reminder-dates";

describe("localDateKey (IST)", () => {
  test("keeps the same date when UTC evening is still IST evening", () => {
    // 18:00 UTC = 23:30 IST, same calendar day
    assert.strictEqual(localDateKey(new Date("2026-10-20T18:00:00Z")), "2026-10-20");
  });

  test("rolls to the next day once IST passes midnight", () => {
    // 19:00 UTC = 00:30 IST the next day
    assert.strictEqual(localDateKey(new Date("2026-10-20T19:00:00Z")), "2026-10-21");
  });

  test("IST offset is exactly 5.5 hours", () => {
    assert.strictEqual(IST_OFFSET_MS, 5.5 * 60 * 60 * 1000);
  });
});

describe("addDays", () => {
  test("rolls across a month boundary", () => {
    assert.strictEqual(addDays("2026-01-31", 1), "2026-02-01");
  });

  test("30-day ghost window: 30 days before Oct 20 is Sep 20", () => {
    assert.strictEqual(addDays("2026-10-20", -30), "2026-09-20");
  });

  test("15-day follow-up window", () => {
    assert.strictEqual(addDays("2026-10-20", -15), "2026-10-05");
  });

  test("rolls across a year boundary", () => {
    assert.strictEqual(addDays("2026-01-10", -15), "2025-12-26");
  });
});

describe("localDayRangeUtc", () => {
  test("an IST day spans 18:30 UTC to 18:30 UTC", () => {
    const { start, end } = localDayRangeUtc("2026-10-20");
    assert.strictEqual(start.toISOString(), "2026-10-19T18:30:00.000Z");
    assert.strictEqual(end.toISOString(), "2026-10-20T18:30:00.000Z");
  });

  test("range is exactly 24 hours", () => {
    const { start, end } = localDayRangeUtc("2026-03-01");
    assert.strictEqual(end.getTime() - start.getTime(), 24 * 60 * 60 * 1000);
  });
});
