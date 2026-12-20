import { describe, expect, it } from "vitest";
import { selectColumnNames, withUniqueColumns } from "./select-columns";

describe("selectColumnNames", () => {
  it("reads drizzle's qualified columns and aliases", () => {
    expect(
      selectColumnNames(
        'select "lab_result"."id", "lab_panel"."id", count(*) as "n", coalesce("a", ",") from "lab_result" inner join "lab_panel" on 1',
      ),
    ).toEqual(["id", "id", "n", 'coalesce("a", ",")'.toLowerCase()]);
  });

  it("ignores statements that are not selects", () => {
    expect(selectColumnNames('insert into "x" values (?)')).toBeNull();
  });
});

describe("withUniqueColumns", () => {
  it("wraps a select whose columns repeat a name", () => {
    const sql = 'select "a"."id", "b"."id" from "a" inner join "b" on "a"."id" = "b"."a_id"';
    expect(withUniqueColumns(sql)).toBe(`select * from (${sql})`);
  });

  it("leaves a select with distinct names alone", () => {
    const sql =
      'select "a"."id", "b"."name" from "a" inner join "b" on 1 where "x" = (select "id" from "c")';
    expect(withUniqueColumns(sql)).toBe(sql);
  });

  it("leaves returning statements alone", () => {
    const sql = 'insert into "a" ("id") values (?) returning "id"';
    expect(withUniqueColumns(sql)).toBe(sql);
  });
});
