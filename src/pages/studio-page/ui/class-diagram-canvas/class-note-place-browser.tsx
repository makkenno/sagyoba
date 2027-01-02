import { MantineProvider } from "@mantine/core";
import { useState } from "react";
import { createRoot } from "react-dom/client";
import { expect, it } from "vite-plus/test";
import { page } from "vite-plus/test/browser/context";
import { classDiagramTemplate, moveClassDiagramElements } from "../../../../entities/flowchart";
import type { ClassDiagramSelection } from "../../model/studio-tools/element-selection";
import { ClassDiagramCanvas } from "./class-diagram-canvas";
import "@mantine/core/styles.css";
import "../studio-page.css";

it("puts a note next to the selected class", async () => {
  await withCanvas("class_user", async (container) => {
    const note = await addNote(container);
    const user = readBox(container, "class_user");
    expect(note.left).toBeGreaterThan(user.right);
    expect(note.top).toBeCloseTo(user.top, 0);
  });
});

it("puts a note in a free place when the selected class was removed from the file", async () => {
  await withCanvas("removed_class", async (container) => {
    const note = await addNote(container);
    for (const { id } of initialDiagram.classModel.classes) {
      expect(isOverlapping(note, readBox(container, id))).toBe(false);
    }
  });
});

/** 1つのクラスが、図の原点をふさいでいる図。 */
const initialDiagram = moveClassDiagramElements(
  classDiagramTemplate,
  new Map([["class_user", { x: -40, y: -40 }]]),
);

async function withCanvas(
  selectedClassId: string,
  check: (container: HTMLElement) => Promise<void>,
) {
  const container = document.createElement("div");
  container.style.cssText = "height:800px;width:1200px;display:grid";
  document.body.append(container);
  const root = createRoot(container);
  root.render(
    <MantineProvider>
      <NoteHarness selectedClassId={selectedClassId} />
    </MantineProvider>,
  );
  try {
    await expect.poll(() => container.querySelectorAll(".react-flow__node").length).toBe(2);
    await check(container);
  } finally {
    root.unmount();
    container.remove();
  }
}

export function NoteHarness({ selectedClassId }: { readonly selectedClassId: string }) {
  const [diagram, setDiagram] = useState(initialDiagram);
  const [selection, setSelection] = useState<ClassDiagramSelection>({
    id: selectedClassId,
    type: "class",
  });
  return (
    <ClassDiagramCanvas
      diagram={diagram}
      selection={selection}
      onClearSelection={() => {}}
      onEdit={(edit) => {
        const next = edit(diagram);
        setDiagram(next);
        return Promise.resolve(next);
      }}
      onSelect={setSelection}
    />
  );
}

async function addNote(container: HTMLElement): Promise<DOMRect> {
  await page.getByRole("button", { exact: true, name: "付箋を追加" }).click();
  await expect.element(page.getByRole("textbox", { name: "付箋の文" })).toHaveFocus();
  return readBox(container, "note_1");
}

function readBox(container: HTMLElement, id: string): DOMRect {
  const node = container.querySelector(`.react-flow__node[data-id="${id}"]`);
  if (node === null) throw new TypeError(`Missing node: ${id}`);
  return node.getBoundingClientRect();
}

function isOverlapping(left: DOMRect, right: DOMRect): boolean {
  return (
    left.left < right.right &&
    right.left < left.right &&
    left.top < right.bottom &&
    right.top < left.bottom
  );
}
