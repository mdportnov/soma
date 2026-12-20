import { describe, expect, it } from "vitest";
import {
  canonicalSymptomName,
  checkBp,
  checkWeight,
  daysBetween,
  isLowBp,
  nowHHMM,
  parseTypedNumber,
  recentSymptomNames,
  splitBpText,
  weightHint,
} from "./vitals-input";

describe("parseTypedNumber", () => {
  it("reads decimal commas, spaces and trailing units", () => {
    expect(parseTypedNumber("72,4")).toBe(72.4);
    expect(parseTypedNumber(" 72.4 kg")).toBe(72.4);
    expect(parseTypedNumber("72,4кг")).toBe(72.4);
    expect(parseTypedNumber("160 lbs")).toBe(160);
    expect(parseTypedNumber(".5")).toBe(0.5);
    expect(parseTypedNumber("")).toBeNull();
    expect(parseTypedNumber("   ")).toBeNull();
    expect(parseTypedNumber("7o")).toBeNaN();
    expect(parseTypedNumber("-5")).toBeNaN();
    expect(parseTypedNumber("1.2.3")).toBeNaN();
  });
});

describe("checkWeight", () => {
  it("validates in the profile's units", () => {
    expect(checkWeight("72,4", false)).toEqual({ ok: true, kg: 72.4 });
    expect(checkWeight("160", true)).toEqual({ ok: true, kg: 72.57 });
    expect(checkWeight("", false)).toMatchObject({ ok: false, issue: "empty" });
    expect(checkWeight("abc", false)).toMatchObject({ ok: false, issue: "invalid" });
    expect(checkWeight("7", false)).toMatchObject({ ok: false, issue: "low", min: 20, max: 400 });
    expect(checkWeight("720", false)).toMatchObject({ ok: false, issue: "high" });
    expect(checkWeight("30", true)).toMatchObject({ ok: false, issue: "low", min: 44, max: 882 });
  });
});

describe("weightHint", () => {
  const last = { kg: 72, date: "2026-12-10" };
  it("accepts normal fluctuation and first entries", () => {
    expect(weightHint(73.5, "2026-12-11", last, false)).toBeNull();
    expect(weightHint(60, "2026-12-11", null, false)).toBeNull();
    expect(weightHint(66, "2027-03-10", last, false)).toBeNull();
  });
  it("flags implausible jumps and the other unit system", () => {
    expect(weightHint(78, "2026-12-11", last, false)).toEqual({
      kind: "jump",
      deltaKg: 6,
      days: 1,
    });
    expect(weightHint(158.7, "2026-12-11", last, false)).toEqual({ kind: "otherUnit" });
    expect(weightHint(32.7, "2026-12-11", last, true)).toEqual({ kind: "otherUnit" });
  });
});

describe("checkBp", () => {
  it("accepts a plausible reading with an optional pulse", () => {
    expect(checkBp("120", "80", "")).toEqual({
      ok: true,
      systolic: 120,
      diastolic: 80,
      pulse: null,
    });
    expect(checkBp("120", "80", "64")).toMatchObject({ ok: true, pulse: 64 });
  });
  it("reports incomplete, out-of-range, fractional and swapped values", () => {
    expect(checkBp("120", "", "")).toEqual({ ok: false, complete: false, issues: {} });
    expect(checkBp("80", "120", "")).toEqual({
      ok: false,
      complete: true,
      issues: { order: true },
    });
    expect(checkBp("1200", "80", "300")).toEqual({
      ok: false,
      complete: true,
      issues: { systolic: "high", pulse: "high" },
    });
    expect(checkBp("120.5", "20", "x")).toEqual({
      ok: false,
      complete: true,
      issues: { systolic: "invalid", diastolic: "low", pulse: "invalid" },
    });
  });
});

describe("splitBpText", () => {
  it("splits whole readings typed into one field", () => {
    expect(splitBpText("120/80")).toEqual({ systolic: "120", diastolic: "80", pulse: "" });
    expect(splitBpText(" 135 / 85  72 ")).toEqual({
      systolic: "135",
      diastolic: "85",
      pulse: "72",
    });
    expect(splitBpText("120 80")).toEqual({ systolic: "120", diastolic: "80", pulse: "" });
    expect(splitBpText("120")).toBeNull();
    expect(splitBpText("120/")).toBeNull();
  });
});

describe("small helpers", () => {
  it("classifies low pressure, formats time, counts days", () => {
    expect(isLowBp(85, 70)).toBe(true);
    expect(isLowBp(110, 55)).toBe(true);
    expect(isLowBp(110, 70)).toBe(false);
    expect(nowHHMM(new Date(2026, 0, 1, 7, 5))).toBe("07:05");
    expect(daysBetween("2026-12-31", "2027-01-02")).toBe(2);
    expect(daysBetween("2027-01-02", "2026-12-31")).toBe(-2);
  });

  it("lists recent symptoms newest first, once each", () => {
    const rows = [
      { symptomName: "Headache", date: "2026-12-01", time: null },
      { symptomName: "nausea", date: "2026-12-05", time: "08:00" },
      { symptomName: "headache", date: "2026-12-05", time: "09:00" },
      { symptomName: " ", date: "2026-12-06", time: null },
    ];
    expect(recentSymptomNames(rows)).toEqual(["headache", "nausea"]);
    expect(recentSymptomNames(rows, 1)).toEqual(["headache"]);
    expect(canonicalSymptomName("  HEADACHE ", ["Headache"])).toBe("Headache");
    expect(canonicalSymptomName("Back  pain", ["Headache"])).toBe("Back pain");
  });
});
