import { createAvailableId } from "./diagram-element-id";
import { getNextOrder } from "./ordered-items";
import type {
  ErDiagramAttribute,
  ErDiagramCardinality,
  ErDiagramRelationship,
  TextDiagram,
  TextDiagramPosition,
} from "./types";

type ErDiagramEntityItem = NonNullable<TextDiagram["erModel"]>["entities"][number];

export function addErDiagramEntity(
  diagram: TextDiagram,
  input: { readonly position?: TextDiagramPosition } = {},
): TextDiagram {
  const model = diagram.erModel ?? { entities: [], relationships: [] };
  const order = getNextOrder(model.entities);

  return {
    ...diagram,
    erModel: {
      ...model,
      entities: [
        ...model.entities,
        {
          attributes: [],
          id: createAvailableId(
            "entity",
            model.entities.map((entity) => entity.id),
          ),
          name: `ENTITY_${order}`,
          order,
          position: input.position ?? toDefaultEntityPosition(order),
        },
      ],
    },
  };
}

export function updateErDiagramEntity(
  diagram: TextDiagram,
  input: { readonly entityId: string } & Partial<Pick<ErDiagramEntityItem, "name">>,
): TextDiagram {
  const { entityId, ...updates } = input;

  return updateErModel(diagram, (model) => ({
    ...model,
    entities: model.entities.map((entity) =>
      entity.id === entityId ? { ...entity, ...updates } : entity,
    ),
  }));
}

export function addErDiagramAttribute(
  diagram: TextDiagram,
  input: { readonly entityId: string },
): TextDiagram {
  return updateErModel(diagram, (model) => ({
    ...model,
    entities: model.entities.map((entity) =>
      entity.id === input.entityId ? addAttributeToEntity(entity) : entity,
    ),
  }));
}

export function updateErDiagramAttribute(
  diagram: TextDiagram,
  input: { readonly attributeId: string; readonly entityId: string } & Partial<
    Pick<ErDiagramAttribute, "key" | "name" | "nullable" | "type">
  >,
): TextDiagram {
  return updateErModel(diagram, (model) => ({
    ...model,
    entities: model.entities.map((entity) =>
      entity.id === input.entityId ? updateAttributeInEntity(entity, input) : entity,
    ),
  }));
}

export function addErDiagramRelationship(
  diagram: TextDiagram,
  input: { readonly toCardinality: ErDiagramCardinality } & Partial<
    Pick<ErDiagramRelationship, "fromEntityId" | "toEntityId">
  >,
): TextDiagram {
  const model = diagram.erModel ?? { entities: [], relationships: [] };
  const from =
    model.entities.find((entity) => entity.id === input.fromEntityId) ?? model.entities[0];
  const to =
    model.entities.find((entity) => entity.id === input.toEntityId) ??
    model.entities.find((entity) => entity.id !== from?.id) ??
    model.entities[0];

  if (from === undefined || to === undefined) {
    return diagram;
  }

  return {
    ...diagram,
    erModel: {
      ...model,
      relationships: [
        ...model.relationships,
        {
          fromCardinality: "one",
          fromEntityId: from.id,
          id: createAvailableId(
            "relationship",
            model.relationships.map((item) => item.id),
          ),
          label: "relates",
          order: getNextOrder(model.relationships),
          toCardinality: input.toCardinality,
          toEntityId: to.id,
        },
      ],
    },
  };
}

export function removeErDiagramElements(
  diagram: TextDiagram,
  input: { readonly entityIds: readonly string[]; readonly relationshipIds: readonly string[] },
): TextDiagram {
  const entityIds = new Set(input.entityIds);
  const relationshipIds = new Set(input.relationshipIds);
  return updateErModel(diagram, (model) => ({
    ...model,
    entities: model.entities.filter((entity) => !entityIds.has(entity.id)),
    relationships: model.relationships.filter(
      (relationship) =>
        !relationshipIds.has(relationship.id) &&
        !entityIds.has(relationship.fromEntityId) &&
        !entityIds.has(relationship.toEntityId),
    ),
  }));
}

/** ドラッグや自動整列で決めた位置を入れる。位置が変わらなければ同じ図を返す。 */
export function moveErDiagramEntities(
  diagram: TextDiagram,
  positions: ReadonlyMap<string, TextDiagramPosition>,
): TextDiagram {
  const model = diagram.erModel;
  if (model === undefined) return diagram;
  let moved = false;
  const entities = model.entities.map((entity) => {
    const position = positions.get(entity.id);
    if (
      position === undefined ||
      (entity.position?.x === position.x && entity.position.y === position.y)
    ) {
      return entity;
    }
    moved = true;
    return { ...entity, position: { x: position.x, y: position.y } };
  });
  return moved ? { ...diagram, erModel: { ...model, entities } } : diagram;
}

export function removeErDiagramAttribute(
  diagram: TextDiagram,
  input: { readonly attributeId: string; readonly entityId: string },
) {
  return updateErModel(diagram, (model) => ({
    ...model,
    entities: model.entities.map((entity) =>
      entity.id === input.entityId
        ? {
            ...entity,
            attributes: entity.attributes.filter((attribute) => attribute.id !== input.attributeId),
          }
        : entity,
    ),
  }));
}

export function updateErDiagramRelationship(
  diagram: TextDiagram,
  input: { readonly relationshipId: string } & Partial<
    Pick<
      ErDiagramRelationship,
      "fromCardinality" | "fromEntityId" | "identifying" | "label" | "toCardinality" | "toEntityId"
    >
  >,
): TextDiagram {
  const { relationshipId, ...updates } = input;

  return updateErModel(diagram, (model) => ({
    ...model,
    relationships: model.relationships.map((relationship) =>
      relationship.id === relationshipId ? { ...relationship, ...updates } : relationship,
    ),
  }));
}

function addAttributeToEntity(entity: ErDiagramEntityItem) {
  const order = getNextOrder(entity.attributes);

  return {
    ...entity,
    attributes: [
      ...entity.attributes,
      {
        id: createAvailableId(
          "attribute",
          entity.attributes.map((attribute) => attribute.id),
        ),
        name: `field_${order}`,
        order,
        type: "string",
      },
    ],
  };
}

function updateAttributeInEntity(
  entity: ErDiagramEntityItem,
  input: { readonly attributeId: string } & Partial<
    Pick<ErDiagramAttribute, "key" | "name" | "nullable" | "type">
  >,
) {
  const { attributeId, ...updates } = input;

  return {
    ...entity,
    attributes: entity.attributes.map((attribute) =>
      attribute.id === attributeId ? { ...attribute, ...updates } : attribute,
    ),
  };
}

function updateErModel(
  diagram: TextDiagram,
  update: (model: NonNullable<TextDiagram["erModel"]>) => NonNullable<TextDiagram["erModel"]>,
) {
  return { ...diagram, erModel: update(diagram.erModel ?? { entities: [], relationships: [] }) };
}

function toDefaultEntityPosition(order: number) {
  return {
    x: 72 + ((order - 1) % 3) * 400,
    y: 80 + Math.floor((order - 1) / 3) * 224,
  };
}
