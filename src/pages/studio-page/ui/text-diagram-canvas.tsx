import { t } from "../../../shared/lib/i18n";
import type { TextDiagram } from "../../../entities/flowchart";
import {
  toClassSelection,
  toErSelection,
  toStateSelection,
  type ElementSelection,
} from "../model/studio-tools/element-selection";
import { ClassDiagramCanvas } from "./class-diagram-canvas/class-diagram-canvas";
import { ErDiagramCanvas } from "./er-diagram-canvas/er-diagram-canvas";
import { StateDiagramCanvas } from "./state-diagram-canvas/state-diagram-canvas";
import type { StateCanvasEditor } from "./state-diagram-canvas/state-canvas-types";

type TextDiagramCanvasProps = {
  readonly diagram: TextDiagram;
  readonly onClearSelection: () => void;
  readonly onEdit: StateCanvasEditor;
  readonly onSelect: (selection: ElementSelection) => void;
  readonly selection: ElementSelection | undefined;
};

export function TextDiagramCanvas(props: TextDiagramCanvasProps) {
  return (
    <section className="text-diagram-canvas" aria-label={t("Mermaid ソース編集")}>
      <TextDiagramCanvasByType {...props} />
    </section>
  );
}

function TextDiagramCanvasByType({ selection, ...common }: TextDiagramCanvasProps) {
  if (common.diagram.type === "class") {
    return <ClassDiagramCanvas {...common} selection={toClassSelection(selection)} />;
  }
  if (common.diagram.type === "state") {
    return <StateDiagramCanvas {...common} selection={toStateSelection(selection)} />;
  }
  return <ErDiagramCanvas {...common} selection={toErSelection(selection)} />;
}
