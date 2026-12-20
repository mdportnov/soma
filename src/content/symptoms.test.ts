import { describe, expect, it } from "vitest";
import { SYMPTOM_CATEGORIES, SYMPTOMS, findCatalogSymptom } from "./symptoms";

describe("symptom catalog", () => {
  it("has unique names in both languages and only known categories", () => {
    const en = SYMPTOMS.map((x) => x.en.toLowerCase());
    const ru = SYMPTOMS.map((x) => x.ru.toLowerCase());
    expect(new Set(en).size).toBe(en.length);
    expect(new Set(ru).size).toBe(ru.length);
    expect(SYMPTOMS.every((x) => SYMPTOM_CATEGORIES.includes(x.category))).toBe(true);
  });

  it("finds an entry by either name, ignoring case", () => {
    expect(findCatalogSymptom("headache")?.ru).toBe("Головная боль");
    expect(findCatalogSymptom(" насморк ")?.en).toBe("Runny nose");
    expect(findCatalogSymptom("unknown")).toBeUndefined();
  });
});
