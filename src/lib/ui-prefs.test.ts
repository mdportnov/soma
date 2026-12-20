import { describe, expect, it } from "vitest";
import { sanitizeInterfacePrefs, weekStartsOn } from "./ui-prefs";

describe("interface prefs", () => {
  it("drops unknown or malformed values", () => {
    expect(
      sanitizeInterfacePrefs({
        startPage: "https://evil",
        weekStart: "friday",
        quickHidden: ["bp", "nope"],
        widths: { vitals: "full", bogus: "half", now: "huge" },
      }),
    ).toEqual({
      startPage: "/",
      weekStart: "auto",
      quickHidden: ["bp"],
      widths: { vitals: "full" },
    });
    expect(sanitizeInterfacePrefs(null).startPage).toBe("/");
    expect(sanitizeInterfacePrefs({ startPage: "/journal" }).startPage).toBe("/journal");
  });

  it("picks the first weekday from the choice or the language", () => {
    expect(weekStartsOn("auto", "ru")).toBe(1);
    expect(weekStartsOn("auto", "en")).toBe(0);
    expect(weekStartsOn("sunday", "ru")).toBe(0);
    expect(weekStartsOn("monday", "en")).toBe(1);
  });
});
