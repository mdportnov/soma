import { describe, expect, it } from "vitest";
import { CONDITION_CATEGORIES, CONDITIONS, getCondition } from "./conditions";
import { normalizeLabel } from "@/lib/fuzzy";

describe("condition catalog", () => {
  it("has unique ids and unique names in each language", () => {
    const ids = CONDITIONS.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const lang of ["en", "ru"] as const) {
      const names = CONDITIONS.map((c) => normalizeLabel(c[lang]));
      const dupes = names.filter((n, i) => names.indexOf(n) !== i);
      expect(dupes).toEqual([]);
    }
  });

  it("fills every field with well-formed values", () => {
    for (const c of CONDITIONS) {
      expect(c.id).toMatch(/^[a-z0-9_]+$/);
      expect(CONDITION_CATEGORIES).toContain(c.category);
      expect(c.en.trim()).not.toBe("");
      expect(c.ru).toMatch(/[а-яё]/i);
      if (c.icd) expect(c.icd).toMatch(/^[A-Z]\d{2}(\.\d{1,2})?$/);
      for (const a of [...c.aliasesEn, ...c.aliasesRu]) expect(a.trim()).toBe(a);
    }
  });

  it("covers every category and the everyday illnesses", () => {
    for (const cat of CONDITION_CATEGORIES) {
      expect(CONDITIONS.some((c) => c.category === cat)).toBe(true);
    }
    for (const id of [
      "arvi",
      "influenza",
      "covid19",
      "mycoplasma",
      "tonsillitis",
      "gastroenteritis",
    ]) {
      expect(getCondition(id)?.course).toBe("acute");
    }
    expect(getCondition("hypertension")?.course).toBe("chronic");
    expect(getCondition("nope")).toBeNull();
    expect(getCondition(null)).toBeNull();
    expect(CONDITIONS.length).toBeGreaterThan(300);
  });
});
