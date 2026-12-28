import type { DiagramHeader } from "./diagram-file-format";

/** 保存先から読んだ値が、共通の項目と、種類に合った中身を持つか。 */
export function isStoredDiagram(
  value: unknown,
  {
    listKeys,
    modelKey,
    type,
  }: {
    readonly listKeys: readonly string[];
    readonly modelKey: string;
    readonly type: string;
  },
): value is DiagramHeader {
  if (!isObjectRecord(value) || value.type !== type) return false;
  const model = value[modelKey];
  return (
    ["createdAt", "id", "title", "updatedAt"].every((key) => typeof value[key] === "string") &&
    isObjectRecord(model) &&
    listKeys.every((key) => Array.isArray(model[key]))
  );
}

function isObjectRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}
