import { describe, expect, it } from "vitest";
import { hotkeyKind, parseQuickEntry } from "./quick-entry";

describe("parseQuickEntry", () => {
  it("reads weight only when it is named or has a unit", () => {
    expect(parseQuickEntry("вес 77.4", false)).toMatchObject({ kind: "weight", kg: 77.4 });
    expect(parseQuickEntry("77,4 кг", false)).toMatchObject({ kind: "weight", kg: 77.4 });
    expect(parseQuickEntry("weight: 80", false)).toMatchObject({ kind: "weight", kg: 80 });
    expect(parseQuickEntry("170 lb", false)).toMatchObject({ kind: "weight", kg: 77.11 });
    expect(parseQuickEntry("w 170", true)).toMatchObject({ kind: "weight", kg: 77.11 });
    expect(parseQuickEntry("77", false)).toBeNull();
    expect(parseQuickEntry("вес 7", false)).toBeNull();
    expect(parseQuickEntry("вес abc", false)).toBeNull();
  });

  it("reads blood pressure with a slash or a keyword", () => {
    expect(parseQuickEntry("125/82", false)).toEqual({
      kind: "bp",
      systolic: 125,
      diastolic: 82,
      pulse: null,
    });
    expect(parseQuickEntry("давление 125 82 64", false)).toMatchObject({ pulse: 64 });
    expect(parseQuickEntry("bp 120/80/70", false)).toMatchObject({ systolic: 120, pulse: 70 });
    expect(parseQuickEntry("80/120", false)).toBeNull();
    expect(parseQuickEntry("125 82", false)).toBeNull();
    expect(parseQuickEntry("", false)).toBeNull();
    expect(parseQuickEntry("ферритин", false)).toBeNull();
  });
});

describe("hotkeyKind", () => {
  it("maps letters on both layouts and ignores the rest", () => {
    expect(hotkeyKind("W")).toBe("weight");
    expect(hotkeyKind("и")).toBe("bp");
    expect(hotkeyKind("x")).toBeNull();
  });
});
