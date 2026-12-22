import type { TextDiagram } from "./types";

export function isTextDiagram(value: unknown): value is TextDiagram {
  if (!isObjectRecord(value)) {
    return false;
  }

  return (
    typeof value.id === "string" &&
    typeof value.title === "string" &&
    isTextDiagramType(value.type) &&
    typeof value.source === "string" &&
    typeof value.createdAt === "string" &&
    typeof value.updatedAt === "string"
  );
}

function isTextDiagramType(value: unknown): boolean {
  return value === "class" || value === "er" || value === "state";
}

function isObjectRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}
