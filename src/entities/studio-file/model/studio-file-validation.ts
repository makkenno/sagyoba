import {
  isFlowchartDiagram,
  isWrittenDocument,
  type WrittenDocument,
} from "../../flowchart/@x/studio-file";
import { diagramFormats } from "./diagram-formats";
import type { StudioFile } from "./types";

export function isStudioFile(value: unknown): value is StudioFile {
  return (
    isFlowchartDiagram(value) ||
    Object.values(diagramFormats).some((format) => format.isDiagram(value)) ||
    isWritten(value)
  );
}

function isWritten(value: unknown): value is WrittenDocument {
  return (
    isObjectRecord(value) &&
    typeof value.type === "string" &&
    isWrittenDocument({ type: value.type }) &&
    ["createdAt", "id", "text", "title", "updatedAt"].every((key) => typeof value[key] === "string")
  );
}

export function isObjectRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}
