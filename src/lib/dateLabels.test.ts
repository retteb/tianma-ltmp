import { describe, expect, it } from "vitest";
import { formatDayOfYear } from "./dateLabels";

describe("formatDayOfYear", () => {
  it("uses the selected non-leap year for day 60", () => {
    expect(formatDayOfYear(60, 2023)).toBe("3月1日");
    expect(formatDayOfYear(60, 2025)).toBe("3月1日");
  });
  it("preserves leap day and the final day of the year", () => {
    expect(formatDayOfYear(60, 2024)).toBe("2月29日");
    expect(formatDayOfYear(365, 2023)).toBe("12月31日");
  });
});
