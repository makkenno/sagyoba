import { canvasAriaLabels } from "./canvas-aria-labels";
import { canvasFitOptions, canvasMinZoom } from "./canvas-fit";

/** どのキャンバスでも同じ、ReactFlow の見せ方。 */
export const canvasViewProps = {
  ariaLabelConfig: canvasAriaLabels,
  fitView: true,
  fitViewOptions: canvasFitOptions,
  minZoom: canvasMinZoom,
} as const;
