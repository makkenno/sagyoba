import type { Edge, Node } from "@xyflow/react";
import type { MindmapDiagram } from "../../../../entities/flowchart";
import type { MindmapDiagramEdit } from "../../model/flowchart-editor/use-text-diagram-history";
import type { MindmapSelection } from "../../model/studio-tools/element-selection";

/** 書いている枝の文への操作。 */
export type BranchWriting = {
  readonly label: string;
  /** 文を書き終えた。 */
  readonly onFinish: (finish: WritingFinish) => void;
  readonly onCancel: () => void;
  readonly onChange: (label: string) => void;
};

/** 書き終え方。Tab のときは、続けて子を書く。ほかを押して終えたときは、フォーカスを動かさない。 */
export type WritingFinish = "blur" | "child" | "done";

type BranchData = Record<string, unknown> & {
  readonly isRoot: boolean;
  readonly label: string;
  readonly onRename: () => void;
  readonly size: { readonly height: number; readonly width: number };
  /** 書いているあいだだけある。 */
  readonly writing: BranchWriting | undefined;
};

export type MindmapNode = Node<BranchData, "mindmap-branch">;
export type MindmapEdge = Edge;

export type MindmapCanvasProps = {
  readonly diagram: MindmapDiagram;
  readonly onClearSelection: () => void;
  /** 図を1回編集する（元に戻す1回分）。編集後の図を返す。 */
  readonly onEdit: (edit: MindmapDiagramEdit) => Promise<MindmapDiagram | undefined>;
  readonly onSelect: (selection: MindmapSelection) => void;
  readonly selection: MindmapSelection | undefined;
};
