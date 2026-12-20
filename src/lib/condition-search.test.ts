import { describe, expect, it } from "vitest";
import {
  catalogMatch,
  customNames,
  diagnosisLabel,
  findExisting,
  matchScore,
  searchConditions,
} from "./condition-search";

const ids = (q: string, lang: "en" | "ru" = "ru", limit = 3) =>
  searchConditions(q, { lang, limit }).map((o) => (o.kind === "catalog" ? o.entry.id : o.name));

describe("searchConditions", () => {
  it("finds everyday illnesses by medical and colloquial names in both languages", () => {
    expect(ids("орви")[0]).toBe("arvi");
    expect(ids("простуда")[0]).toBe("arvi");
    expect(ids("ветрянка")[0]).toBe("chickenpox");
    expect(ids("гайморит")[0]).toBe("sinusitis_acute");
    expect(ids("свинка")[0]).toBe("mumps");
    expect(ids("микоплазма")).toContain("mycoplasma");
    expect(ids("strep throat", "en")[0]).toBe("strep_throat");
    expect(ids("flu", "en")[0]).toBe("influenza");
    expect(ids("грипп", "en")[0]).toBe("influenza");
  });

  it("tolerates typos and finds by ICD code", () => {
    expect(ids("микаплазма")).toContain("mycoplasma");
    expect(ids("пневмания")[0]).toBe("pneumonia");
    expect(ids("J15.7")[0]).toBe("pneumonia_mycoplasma");
    expect(ids("j157")[0]).toBe("pneumonia_mycoplasma");
    expect(ids("")).toEqual([]);
  });

  it("reports which alias matched and ranks the user's own names", () => {
    const [top] = searchConditions("ангина", { lang: "ru" });
    expect(top).toMatchObject({ kind: "catalog", via: null });
    const [alias] = searchConditions("простуда", { lang: "ru" });
    expect(alias).toMatchObject({ kind: "catalog", via: "простуда" });
    const custom = searchConditions("колит", {
      lang: "ru",
      custom: [
        { name: "Колит после антибиотиков", uses: 2 },
        { name: "ангина", uses: 1 },
      ],
    });
    expect(custom[0]).toMatchObject({ kind: "custom", name: "Колит после антибиотиков" });
    expect(
      searchConditions("ангина", { lang: "ru", custom: [{ name: "ангина", uses: 1 }] }).some(
        (o) => o.kind === "custom",
      ),
    ).toBe(false);
  });
});

describe("findExisting and helpers", () => {
  it("spots names that already exist before adding them", () => {
    expect(findExisting("Ангина", { lang: "ru" })).toMatchObject({ entry: { id: "tonsillitis" } });
    expect(findExisting("микоплазмоз", { lang: "ru" })).toMatchObject({
      entry: { id: "mycoplasma" },
    });
    expect(findExisting("ларингитт", { lang: "ru" })).toMatchObject({
      entry: { id: "laryngitis" },
    });
    expect(
      findExisting("Колит после антибиотиков", {
        lang: "ru",
        custom: [{ name: "колит после антибиотиков", uses: 1 }],
      }),
    ).toMatchObject({ kind: "custom" });
    expect(
      findExisting("колит после антибиотико", {
        lang: "ru",
        custom: [{ name: "Колит после антибиотиков", uses: 1 }],
      }),
    ).toMatchObject({ kind: "custom" });
    expect(findExisting("Синдром Мюнхгаузена по доверенности", { lang: "ru" })).toBeNull();
    expect(findExisting("аб", { lang: "ru" })).toBeNull();
  });

  it("labels, counts and matches", () => {
    expect(diagnosisLabel({ name: "ОРВИ", catalogId: "arvi" }, "en")).toMatch(/cold/i);
    expect(diagnosisLabel({ name: "Своё", catalogId: null }, "en")).toBe("Своё");
    expect(diagnosisLabel({ name: "X", catalogId: "removed" }, "ru")).toBe("X");
    expect(
      customNames([
        { name: "Колит", catalogId: null },
        { name: "колит ", catalogId: null },
        { name: "ОРВИ", catalogId: "arvi" },
        { name: "Акне взрослых" },
        { name: " " },
      ]),
    ).toEqual([
      { name: "Колит", uses: 2 },
      { name: "Акне взрослых", uses: 1 },
    ]);
    expect(catalogMatch("Простуда")?.id).toBe("arvi");
    expect(catalogMatch("")).toBeNull();
    expect(matchScore("ab", "")).toBe(0);
    expect(matchScore("xyz", "abc")).toBe(0);
  });
});
