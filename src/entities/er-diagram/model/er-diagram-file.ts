import {
  applyPosition,
  classDefPattern,
  isStoredDiagram,
  reuseElement,
  toMatchedId,
  type DiagramFileFormat,
} from "../../../shared/lib/diagram-file-format";
import { toErEntityPosition, toErEntitySize } from "./er-diagram-geometry";
import { untitledErDiagramTitle } from "./er-diagram-import";
import {
  generateErDiagramMermaid,
  isErReservedWord,
  toErEntityLines,
  toErRelationshipLine,
  toErTextNames,
} from "./er-diagram-mermaid";
import { getNextOrder } from "../../../shared/lib/ordered-items";
import type { ErDiagram } from "./er-diagram-types";

export const erDiagramFileFormat: DiagramFileFormat<ErDiagram> = {
  createEmpty: (header) => ({
    ...header,
    erModel: { entities: [], relationships: [] },
    type: "er",
  }),
  isDiagram: (value): value is ErDiagram =>
    isStoredDiagram(value, {
      listKeys: ["entities", "relationships"],
      modelKey: "erModel",
      type: "er",
    }),
  keptLines: {
    blockContents: "box",
    // 引用符のいらない名前だけを読める。
    canParseKey: (key) => /^[\p{L}_][\p{L}\p{N}_]*$/u.test(key) && !isErReservedWord(key),
    linePatterns: [classDefPattern],
    beforeTargetsAfterPatterns: [/^(\s*(?:class|style)\s+)(\S+)(\s.*)$/u],
    toClassLine: (key, classNames) => `  class ${key} ${classNames}`,
  },
  rebuild: ({ boxes, current, imported, links }) => {
    const model = imported.erModel;
    const currentEntities = current?.erModel.entities ?? [];
    const orders = new Map(currentEntities.map((entity) => [entity.id, entity.order] as const));
    const nextOrder = getNextOrder(currentEntities);
    return {
      ...imported,
      erModel: {
        // Mermaid は関係に出てきた順に並べるので、エンティティの並びは今の図のものを使う。
        entities: model.entities.map((entity) =>
          reuseElement(entity, currentEntities, boxes, {
            order: orders.get(toMatchedId(entity.id, boxes)) ?? nextOrder + entity.order,
          }),
        ),
        relationships: model.relationships.map((relationship) =>
          reuseElement(relationship, current?.erModel.relationships, links, {
            fromEntityId: toMatchedId(relationship.fromEntityId, boxes),
            order: relationship.order,
            toEntityId: toMatchedId(relationship.toEntityId, boxes),
          }),
        ),
      },
    };
  },
  toBoxes: (diagram) => {
    const { entities } = diagram.erModel;
    const textNames = toErTextNames(entities);
    return entities.map((entity) => ({
      group: textNames.get(entity.id) ?? entity.name,
      id: entity.id,
      label: entity.alias ?? entity.name,
      position: toErEntityPosition(entity),
      size: toErEntitySize(entity),
      text: toErEntityLines(entity, textNames).join("\n"),
    }));
  },
  toLinks: (diagram) => {
    const { entities, relationships } = diagram.erModel;
    const textNames = toErTextNames(entities);
    return relationships.map((relationship) => ({
      group: JSON.stringify([
        textNames.get(relationship.fromEntityId),
        textNames.get(relationship.toEntityId),
      ]),
      id: relationship.id,
      label: relationship.label,
      sourceId: relationship.fromEntityId,
      targetId: relationship.toEntityId,
      text: toErRelationshipLine(relationship, textNames),
    }));
  },
  toMermaid: generateErDiagramMermaid,
  untitledTitle: untitledErDiagramTitle,
  withPositions: (diagram, positions) => {
    const model = diagram.erModel;
    return {
      ...diagram,
      erModel: {
        ...model,
        entities: model.entities.map((entity) => applyPosition(entity, positions)),
      },
    };
  },
};
