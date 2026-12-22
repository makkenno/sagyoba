import { generateClassDiagramMermaid } from "./class-diagram-mermaid";
import { generateErDiagramMermaid } from "./er-diagram-mermaid";
import { generateStateDiagramMermaid } from "./state-diagram-mermaid";
import type { TextDiagram } from "./types";

export function generateTextDiagramMermaid(diagram: TextDiagram): string {
  if (diagram.type === "class" && diagram.classModel !== undefined) {
    return generateClassDiagramMermaid(diagram);
  }

  if (diagram.type === "state" && diagram.stateModel !== undefined) {
    return generateStateDiagramMermaid(diagram);
  }

  if (diagram.type === "er" && diagram.erModel !== undefined) {
    return generateErDiagramMermaid(diagram);
  }

  return diagram.source.trimEnd();
}
