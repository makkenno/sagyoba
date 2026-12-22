import { describe, expect, it } from "vite-plus/test";
import { importDiagramMermaid } from "./diagram-import";
import { generateDiagramMermaid } from "./diagram-mermaid";
import { isDiagram } from "./flowchart-diagram-validation";
import { classDiagramTemplate } from "./text-diagram-template";

async function importClass(source: string) {
  const diagram = await importDiagramMermaid(source);
  if (diagram.type !== "class") throw new Error("Expected class diagram");
  return diagram;
}

/** c4-code の Skill の見本と同じ形のコード図。 */
const codeDiagramSource = [
  "---",
  'title: "コード図: Mermaid Studio - シングルページアプリ - 図の保存庫"',
  "---",
  "classDiagram",
  "  class DiagramRepository {",
  "    + get(id: string) Promise~Diagram | undefined~",
  "    + save(diagram: TDiagram) Promise~TDiagram~",
  "  }",
  "  <<interface>> DiagramRepository",
  "  class indexed_db_diagram_repository {",
  "    - databaseName: string",
  "    + createIndexedDbDiagramRepository(options: IndexedDbDiagramRepositoryOptions) DiagramRepository$",
  "    - putDiagram(indexedDb: IDBFactory, databaseName: string, diagram: Diagram) Promise~void~$",
  "  }",
  "  indexed_db_diagram_repository ..> DiagramRepository : 作って返す",
].join("\n");

describe("Mermaid class diagram import", () => {
  it("imports a C4 code diagram and writes the same Mermaid again", async () => {
    const diagram = await importClass(codeDiagramSource);

    expect(isDiagram(diagram)).toBe(true);
    expect(diagram.title).toBe("コード図: Mermaid Studio - シングルページアプリ - 図の保存庫");
    expect(diagram.classModel?.classes).toMatchObject([
      {
        name: "DiagramRepository",
        stereotype: "interface",
        attributes: [],
        methods: [
          { name: "get(id: string)", type: "Promise~Diagram | undefined~", visibility: "public" },
          { name: "save(diagram: TDiagram)", type: "Promise~TDiagram~", visibility: "public" },
        ],
      },
      {
        name: "indexed_db_diagram_repository",
        stereotype: "class",
        attributes: [{ name: "databaseName", type: "string", visibility: "private" }],
        methods: [
          {
            isStatic: true,
            name: "createIndexedDbDiagramRepository(options: IndexedDbDiagramRepositoryOptions)",
          },
          { isStatic: true, type: "Promise~void~", visibility: "private" },
        ],
      },
    ]);
    expect(diagram.classModel?.relations).toEqual([
      expect.objectContaining({
        fromClassId: "indexed_db_diagram_repository",
        label: "作って返す",
        toClassId: "DiagramRepository",
        type: "dependency",
      }),
    ]);
    expect(generateDiagramMermaid(diagram)).toBe(codeDiagramSource);
  });

  it("round trips every relation type, cardinality and classifier", async () => {
    const source = [
      "---",
      'title: "関係の一覧"',
      "---",
      "classDiagram",
      "  class A {",
      "    # count: number$",
      "    ~ run() void*",
      "  }",
      "  <<abstract>> A",
      "  class B {",
      "  }",
      "  class C {",
      "  }",
      "  <<enumeration>> C",
      '  A "1" --> "many" B : 持つ',
      "  A ..> B : 使う",
      "  A o-- B",
      "  A *-- C : 部分にする",
      "  A <|-- B",
      "  A <|.. C",
    ].join("\n");
    const diagram = await importClass(source);

    expect(diagram.classModel?.relations.map((relation) => relation.type)).toEqual([
      "association",
      "dependency",
      "aggregation",
      "composition",
      "extension",
      "implementation",
    ]);
    expect(diagram.classModel?.relations[0]).toMatchObject({
      fromCardinality: "1",
      toCardinality: "many",
    });
    expect(generateDiagramMermaid(diagram)).toBe(source);
  });
});

describe("Mermaid class diagram import of other notations", () => {
  it("reads markers written on the right side in the model direction", async () => {
    const diagram = await importClass(
      [
        "classDiagram",
        "  Child --|> Parent",
        "  Impl ..|> Port",
        "  Part --o Whole",
        "  B <-- A",
      ].join("\n"),
    );

    expect(
      diagram.classModel?.relations.map((relation) => [
        relation.fromClassId,
        relation.type,
        relation.toClassId,
      ]),
    ).toEqual([
      ["Parent", "extension", "Child"],
      ["Port", "implementation", "Impl"],
      ["Whole", "aggregation", "Part"],
      ["A", "association", "B"],
    ]);
  });

  it("round trips the class diagram template", async () => {
    const code = generateDiagramMermaid(classDiagramTemplate);
    const diagram = await importClass(code);

    expect(generateDiagramMermaid(diagram)).toBe(code);
  });

  it("keeps generic type parameters, and drops styles that the class model does not hold", async () => {
    const diagram = await importClass(
      [
        "classDiagram",
        "  class Box~T~ {",
        "    value",
        "  }",
        "  class Shelf",
        "  style Shelf fill:#f9f",
        '  cssClass "Box" highlighted',
        "  Shelf *-- Box",
      ].join("\n"),
    );

    expect(diagram.classModel?.classes.map((classItem) => classItem.name)).toEqual([
      "Box~T~",
      "Shelf",
    ]);
    expect(generateDiagramMermaid(diagram)).toBe(
      [
        "---",
        'title: "インポートしたクラス図"',
        "---",
        "classDiagram",
        "  class Box~T~ {",
        "    + value",
        "  }",
        "  class Shelf {",
        "  }",
        "  Shelf *-- Box",
      ].join("\n"),
    );
  });

  it("rejects notes, namespaces and relations it cannot edit", async () => {
    await expect(importClass('classDiagram\n  class A\n  note for A "メモ"')).rejects.toThrow(
      "ノート",
    );
    await expect(
      importClass("classDiagram\n  namespace Shapes {\n    class Square\n  }"),
    ).rejects.toThrow("名前空間");
    await expect(importClass("classDiagram\n  A -- B")).rejects.toThrow("未対応の関係");
    await expect(importClass("classDiagram\n  A <|--|> B")).rejects.toThrow("未対応の関係");
    await expect(importClass("classDiagram\n  class A\n  <<service>> A")).rejects.toThrow(
      "ステレオタイプ",
    );
  });
});
