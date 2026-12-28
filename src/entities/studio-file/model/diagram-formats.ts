import { classDiagramFileFormat, type ClassDiagram } from "../../class-diagram/@x/studio-file";
import { erDiagramFileFormat, type ErDiagram } from "../../er-diagram/@x/studio-file";
import {
  sequenceDiagramFileFormat,
  type SequenceDiagram,
} from "../../sequence-diagram/@x/studio-file";
import { stateDiagramFileFormat, type StateDiagram } from "../../state-diagram/@x/studio-file";
import type { DiagramFileFormat } from "../../../shared/lib/diagram-file-format";

/** フローチャートのほかの図。ファイルの読み書きは、図の種類ごとの format に任せる。 */
export type DiagramByType = {
  readonly class: ClassDiagram;
  readonly er: ErDiagram;
  readonly sequence: SequenceDiagram;
  readonly state: StateDiagram;
};
export type FormattedDiagram = DiagramByType[keyof DiagramByType];

export const diagramFormats: {
  readonly [TType in keyof DiagramByType]: DiagramFileFormat<DiagramByType[TType]>;
} = {
  class: classDiagramFileFormat,
  er: erDiagramFileFormat,
  sequence: sequenceDiagramFileFormat,
  state: stateDiagramFileFormat,
};
