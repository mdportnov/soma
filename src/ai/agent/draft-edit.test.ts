import { describe, expect, it } from "vitest";
import { editableDraftFields } from "./draft-edit";

describe("editableDraftFields", () => {
  it("reads input types from the item kind's schema", () => {
    const fields = editableDraftFields({ kind: "log_symptom", symptomName: "x", severity: 3 });
    expect(fields).toEqual(
      expect.arrayContaining([
        { key: "symptomName", type: "text", multiline: false },
        { key: "severity", type: "number" },
        { key: "date", type: "date" },
        { key: "time", type: "time" },
        { key: "notes", type: "text", multiline: true },
      ]),
    );
  });

  it("offers an enum's options", () => {
    const fields = editableDraftFields({ kind: "update_allergy_status", allergyId: 1 });
    expect(fields).toEqual([{ key: "status", type: "enum", options: ["active", "resolved"] }]);
  });

  it("knows nothing about an unknown kind", () => {
    expect(editableDraftFields({ kind: "nope" })).toEqual([]);
  });
});
