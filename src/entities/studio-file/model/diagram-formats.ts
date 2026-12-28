import { classDiagramFileFormat, type ClassDiagram } from "../../class-diagram/@x/studio-file";
import { erDiagramFileFormat, type ErDiagram } from "../../er-diagram/@x/studio-file";
import {
  sequenceDiagramFileFormat,
  type SequenceDiagram,
} from "../../sequence-diagram/@x/studio-file";
import { stateDiagramFileFormat, type StateDiagram } from "../../state-diagram/@x/studio-file";
import type { DiagramFileFormat } from "../../../shared/lib/diagram-file-format";

export type FormattedDiagramByType = {
  readonly class: ClassDiagram;
  readonly er: ErDiagram;
  readonly sequence: SequenceDiagram;
  readonly state: StateDiagram;
};
export type FormattedDiagram = FormattedDiagramByType[keyof FormattedDiagramByType];

export const diagramFormats: {
  readonly [TType in keyof FormattedDiagramByType]: DiagramFileFormat<
    FormattedDiagramByType[TType]
  >;
} = {
  class: classDiagramFileFormat,
  er: erDiagramFileFormat,
  sequence: sequenceDiagramFileFormat,
  state: stateDiagramFileFormat,
};
