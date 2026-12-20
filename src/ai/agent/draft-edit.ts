import { z } from "zod";
import { healthChangeSchema } from "./change-schema";
import { validateHealthChangeSet } from "./change-validator";
import { getChatChangeSet, replaceChangeSetItems, type ChangeSetWithItems } from "@/db/chat-repos";

export type DraftFieldInput =
  | { key: string; type: "number" }
  | { key: string; type: "date" }
  | { key: string; type: "time" }
  | { key: string; type: "boolean" }
  | { key: string; type: "text"; multiline: boolean }
  | { key: string; type: "list" }
  | { key: string; type: "enum"; options: string[] };

const LONG_TEXT =
  /^(notes|description|originalText|summary|instructions|reaction|findings|impression)$/;
const DATE_KEY = /(^date$|Date$|^expiresAt$|^birthDate$)/;

type Schema = z.core.$ZodType;

function defOf(schema: Schema): { type: string; [key: string]: unknown } {
  return (schema as unknown as { _zod: { def: { type: string } } })._zod.def;
}

function unwrap(schema: Schema): Schema {
  let current = schema;
  for (;;) {
    const def = defOf(current);
    if (def.type === "optional" || def.type === "nullable" || def.type === "default") {
      current = def.innerType as Schema;
    } else if (def.type === "pipe") {
      current = def.in as Schema;
    } else return current;
  }
}

function kindShape(kind: string): Record<string, Schema> | null {
  for (const option of healthChangeSchema.options) {
    const shape = option.shape as Record<string, Schema>;
    const literal = defOf(shape.kind) as { values?: unknown[] };
    if (literal.values?.includes(kind)) return shape;
  }
  return null;
}

/** How each field of a drafted item can be edited, read from the item kind's schema. */
export function editableDraftFields(payload: Record<string, unknown>): DraftFieldInput[] {
  const shape = typeof payload.kind === "string" ? kindShape(payload.kind) : null;
  if (!shape) return [];
  const fields: DraftFieldInput[] = [];
  for (const [key, field] of Object.entries(shape)) {
    if (key === "kind" || key === "assertionType" || key === "reason" || /Id$|Ref$/.test(key)) {
      continue;
    }
    const def = defOf(unwrap(field));
    if (def.type === "number") fields.push({ key, type: "number" });
    else if (def.type === "boolean") fields.push({ key, type: "boolean" });
    else if (def.type === "enum") {
      fields.push({ key, type: "enum", options: Object.values(def.entries as object) as string[] });
    } else if (def.type === "string") {
      if (key === "time") fields.push({ key, type: "time" });
      else if (DATE_KEY.test(key)) fields.push({ key, type: "date" });
      else fields.push({ key, type: "text", multiline: LONG_TEXT.test(key) });
    } else if (def.type === "array" && defOf(unwrap(def.element as Schema)).type === "string") {
      fields.push({ key, type: "list" });
    }
  }
  return fields;
}

/**
 * Applies the user's edit to one drafted item and validates the whole set again,
 * so a fix that unblocks the item (or a change that now conflicts) shows at once.
 * Throws with the schema's message when the edited value is not acceptable.
 */
export async function editDraftItem(
  profileId: number,
  setId: number,
  itemId: number,
  patch: Record<string, unknown>,
): Promise<ChangeSetWithItems> {
  const set = await getChatChangeSet(setId);
  if (!set || !["draft", "ready"].includes(set.status)) throw new Error("Draft is no longer open");
  const payloads = set.items.map((item) => {
    if (item.id !== itemId) return item.payloadJson;
    const next: Record<string, unknown> = { ...item.payloadJson };
    for (const [key, value] of Object.entries(patch)) {
      if (value === undefined) delete next[key];
      else next[key] = value;
    }
    return next;
  });
  const parsed = z
    .object({ summary: z.string(), items: z.array(healthChangeSchema) })
    .safeParse({ summary: set.summary, items: payloads });
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const field = issue.path[issue.path.length - 1];
    throw new Error(field != null ? `${String(field)}: ${issue.message}` : issue.message);
  }
  const validated = await validateHealthChangeSet(profileId, parsed.data);
  await replaceChangeSetItems(
    setId,
    validated.riskLevel,
    validated.items.map((item, index) => ({ ...item, id: set.items[index].id })),
  );
  const updated = await getChatChangeSet(setId);
  if (!updated) throw new Error("Draft is no longer open");
  return updated;
}
