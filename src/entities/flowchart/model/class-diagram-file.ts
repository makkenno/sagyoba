import {
  applyPosition,
  reuseElement,
  toMatchedId,
  type DiagramFileFormat,
} from "./diagram-file-format";
import { toClassNodeSize, toClassPosition } from "./class-diagram-layout";
import { toClassLines, toClassRelationLine, toClassTextIds } from "./class-diagram-mermaid";
import type { TextDiagram } from "./types";

const emptyModel = { classes: [], relations: [] };

export const classDiagramFileFormat: DiagramFileFormat<TextDiagram> = {
  rebuild: ({ boxes, current, imported, links }) => {
    const model = imported.classModel ?? emptyModel;
    return {
      ...imported,
      classModel: {
        classes: model.classes.map((classItem) =>
          reuseElement(classItem, current?.classModel?.classes, boxes, { order: classItem.order }),
        ),
        relations: model.relations.map((relation) =>
          reuseElement(relation, current?.classModel?.relations, links, {
            fromClassId: toMatchedId(relation.fromClassId, boxes),
            order: relation.order,
            toClassId: toMatchedId(relation.toClassId, boxes),
          }),
        ),
      },
    };
  },
  toBoxes: (diagram) => {
    const { classes } = diagram.classModel ?? emptyModel;
    const textIds = toClassTextIds(classes);
    return classes.map((classItem) => ({
      group: textIds.get(classItem.id) ?? classItem.id,
      id: classItem.id,
      label: classItem.name,
      position: toClassPosition(classItem),
      size: toClassNodeSize(classItem),
      text: toClassLines(classItem, textIds).join("\n"),
    }));
  },
  toLinks: (diagram) => {
    const { classes, relations } = diagram.classModel ?? emptyModel;
    const textIds = toClassTextIds(classes);
    return relations.map((relation) => ({
      group: `${textIds.get(relation.fromClassId)} ${textIds.get(relation.toClassId)}`,
      id: relation.id,
      label: relation.label ?? "",
      sourceId: relation.fromClassId,
      targetId: relation.toClassId,
      text: toClassRelationLine(relation, textIds),
    }));
  },
  withPositions: (diagram, positions) => {
    const model = diagram.classModel ?? emptyModel;
    return {
      ...diagram,
      classModel: {
        ...model,
        classes: model.classes.map((classItem) => applyPosition(classItem, positions)),
      },
    };
  },
};
