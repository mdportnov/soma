/**
 * tauri-plugin-sql hands rows back as objects keyed by column name, so a join
 * that selects two columns with the same name (`lab_result.id` and
 * `lab_panel.id`) loses one of them and every later value shifts by one slot.
 * Wrapping such a query in `select * from (...)` makes SQLite name the repeats
 * `id:1`, `id:2`, … in order, which keeps every value and its position.
 */

/** The output names of a statement's top-level select list, or null when it is not a plain select. */
export function selectColumnNames(sql: string): string[] | null {
  const head = /^\s*select\s+(distinct\s+)?/i.exec(sql);
  if (!head) return null;
  const items: string[] = [];
  let depth = 0;
  let quote: string | null = null;
  let start = head[0].length;
  for (let i = start; i < sql.length; i++) {
    const c = sql[i];
    if (quote) {
      if (c === quote) quote = null;
      continue;
    }
    if (c === '"' || c === "'" || c === "`") quote = c;
    else if (c === "(") depth++;
    else if (c === ")") depth--;
    else if (depth === 0 && c === ",") {
      items.push(sql.slice(start, i));
      start = i + 1;
    } else if (depth === 0 && /\s/.test(c) && /^\s+from\s/i.test(sql.slice(i, i + 6))) {
      items.push(sql.slice(start, i));
      return items.map(outputName);
    }
  }
  items.push(sql.slice(start));
  return items.map(outputName);
}

function outputName(item: string): string {
  const name = /(?:"([^"]+)"|([A-Za-z_][\w]*))\s*$/.exec(item.trim());
  return (name?.[1] ?? name?.[2] ?? item.trim()).toLowerCase();
}

/** The statement to send so that no selected value is lost to a repeated column name. */
export function withUniqueColumns(sql: string): string {
  const names = selectColumnNames(sql);
  if (!names || new Set(names).size === names.length) return sql;
  return `select * from (${sql})`;
}
