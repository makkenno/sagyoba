import {
  untitledDiffTitle,
  untitledFlowchartTitle,
  untitledHtmlTitle,
  untitledMarkdownTitle,
  untitledTableTitle,
} from "../../flowchart/@x/studio-file";
import { diagramFormats } from "./diagram-formats";
import type { StudioFile } from "./types";

/** タイトルのない Mermaid を読み込んだときに付ける名前。 */
export const untitledImportTitles = {
  class: diagramFormats.class.untitledTitle,
  diff: untitledDiffTitle,
  er: diagramFormats.er.untitledTitle,
  flowchart: untitledFlowchartTitle,
  html: untitledHtmlTitle,
  markdown: untitledMarkdownTitle,
  sequence: diagramFormats.sequence.untitledTitle,
  state: diagramFormats.state.untitledTitle,
  table: untitledTableTitle,
} as const satisfies Record<StudioFile["type"], string>;

/** 読み込んだ図に、タイトルが書かれていなかったか。 */
export function isUntitledImport(diagram: Pick<StudioFile, "title" | "type">): boolean {
  return diagram.title === untitledImportTitles[diagram.type];
}
