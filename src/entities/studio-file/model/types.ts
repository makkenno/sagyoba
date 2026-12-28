import type { FileKind } from "./file-kind";
import type { FlowchartDiagram, WrittenDocument } from "../../flowchart/@x/studio-file";
import type { FormattedDiagram } from "./diagram-formats";

export type StudioFile = FlowchartDiagram | FormattedDiagram | WrittenDocument;

export type StudioFileSummary = {
  readonly id: string;
  readonly kind: FileKind;
  readonly title: string;
  readonly updatedAt: string;
};
