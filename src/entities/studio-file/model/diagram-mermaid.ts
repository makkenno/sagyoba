import { generateFlowchartMermaid, isWrittenDocument } from "../../flowchart/@x/studio-file";
import { diagramFormats, type FormattedDiagramByType } from "./diagram-formats";
import type { StudioFile } from "./types";

export function generateDiagramMermaid(diagram: StudioFile): string {
  if (isWrittenDocument(diagram)) return diagram.text;
  if (diagram.type === "flowchart") return generateFlowchartMermaid(diagram);
  return generateFormattedMermaid(diagram.type, diagram);
}

function generateFormattedMermaid<TType extends keyof FormattedDiagramByType>(
  type: TType,
  diagram: FormattedDiagramByType[TType],
): string {
  return diagramFormats[type].toMermaid(diagram);
}
