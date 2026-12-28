import { generateFlowchartMermaid, isWrittenDocument } from "../../flowchart/@x/studio-file";
import { diagramFormats, type DiagramByType } from "./diagram-formats";
import type { StudioFile } from "./types";

/** 図の Mermaid。ノートと HTML は、書いた文をそのまま返す。 */
export function generateDiagramMermaid(diagram: StudioFile): string {
  if (isWrittenDocument(diagram)) return diagram.text;
  if (diagram.type === "flowchart") return generateFlowchartMermaid(diagram);
  return generateFormattedMermaid(diagram.type, diagram);
}

function generateFormattedMermaid<TType extends keyof DiagramByType>(
  type: TType,
  diagram: DiagramByType[TType],
): string {
  return diagramFormats[type].toMermaid(diagram);
}
