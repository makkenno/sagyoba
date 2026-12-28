import type { FileKind } from "./file-kind";
import type { FlowchartDiagram, WrittenDocument } from "../../flowchart/@x/studio-file";
import type { FormattedDiagram } from "./diagram-formats";

/** 左の一覧に並ぶファイルの中身。図、ノート（会話を含む）、HTML のどれか。 */
export type StudioFile = FlowchartDiagram | FormattedDiagram | WrittenDocument;

export type StudioFileSummary = {
  readonly id: string;
  readonly kind: FileKind;
  readonly title: string;
  readonly updatedAt: string;
};
