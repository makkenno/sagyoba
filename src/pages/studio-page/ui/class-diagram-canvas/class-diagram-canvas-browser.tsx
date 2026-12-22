import { MantineProvider } from "@mantine/core";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser/context";
import { createIndexedDbFileRepository, type TextDiagram } from "../../../../entities/flowchart";
import { StudioPage } from "../studio-page";
import "@mantine/core/styles.css";
import "../studio-page.css";

/** クラス図の主な操作を、ユーザーと同じ操作で確かめる。 */

const repository = createIndexedDbFileRepository();

const source = `classDiagram
  class Animal {
    +String name
    +makeSound() void
  }
  class Dog
  class Owner
  Animal <|-- Dog
  Owner "1" o-- "*" Animal : owns`;

let cleanup = () => {};

beforeEach(async () => {
  await page.viewport(1400, 900);
  const summaries = await repository.list();
  await Promise.all(summaries.map((summary) => repository.delete(summary.id)));
});

afterEach(() => {
  cleanup();
});

async function renderImported(): Promise<HTMLElement> {
  const container = document.createElement("div");
  container.style.cssText = "height:880px;width:1380px;display:grid";
  document.body.append(container);
  const root = createRoot(container);
  root.render(
    <MantineProvider>
      <StudioPage />
    </MantineProvider>,
  );
  cleanup = () => {
    root.unmount();
    container.remove();
  };
  await page.getByRole("button", { name: "Mermaid からインポート", exact: true }).click();
  await page.getByRole("textbox", { name: "Mermaid コード", exact: true }).fill(source);
  await page.getByRole("button", { name: "インポート", exact: true }).click();
  await expect.poll(() => readClassIds(container)).toHaveLength(3);
  await expect
    .poll(() => container.querySelectorAll(".react-flow__edge path").length)
    .toBeGreaterThan(0);
  return container;
}

function readClassIds(container: HTMLElement): string[] {
  return [...container.querySelectorAll<HTMLElement>(".react-flow__node-class-node")]
    .map((node) => node.dataset.id ?? "")
    .toSorted();
}

function nodeOf(container: HTMLElement, classId: string): HTMLElement {
  const node = container.querySelector<HTMLElement>(`.react-flow__node[data-id="${classId}"]`);
  if (node === null) throw new Error(`class ${classId} is not on the canvas`);
  return node;
}

async function readSaved(): Promise<TextDiagram> {
  const [summary] = await repository.list();
  const diagram = summary === undefined ? undefined : await repository.get(summary.id);
  if (diagram?.type !== "class") throw new Error("The class diagram was not saved.");
  return diagram;
}

function nextFrame(): Promise<void> {
  return new Promise((resolve) => {
    requestAnimationFrame(() => {
      resolve();
    });
  });
}

/** d3 のドラッグと同じ順にマウスのイベントを送る。 */
async function dragBy(container: HTMLElement, classId: string, dx: number, dy: number) {
  const node = nodeOf(container, classId);
  const header = node.querySelector(".class-diagram-card-header") ?? node;
  const bounds = header.getBoundingClientRect();
  const start = { x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2 };
  const init = (step: number, buttons: number): MouseEventInit => ({
    bubbles: true,
    button: 0,
    buttons,
    cancelable: true,
    clientX: start.x + (dx * step) / 8,
    clientY: start.y + (dy * step) / 8,
    view: window,
  });
  header.dispatchEvent(new MouseEvent("mousedown", init(0, 1)));
  for (let step = 1; step <= 8; step += 1) {
    window.dispatchEvent(new MouseEvent("mousemove", init(step, 1)));
    // oxlint-disable-next-line no-await-in-loop
    await nextFrame();
  }
  window.dispatchEvent(new MouseEvent("mouseup", init(8, 0)));
}

function positionOf(diagram: TextDiagram, classId: string) {
  return diagram.classModel?.classes.find((item) => item.id === classId)?.position;
}

it("draws the relations with their markers, labels and cardinalities", async () => {
  const container = await renderImported();
  expect(container.querySelectorAll(".react-flow__edge")).toHaveLength(2);
  await expect.element(page.getByRole("button", { name: "関係 owns" })).toBeInTheDocument();
  const cardinalities = [...container.querySelectorAll(".class-relation-cardinality")].map(
    (element) => element.textContent,
  );
  expect(cardinalities.toSorted()).toEqual(["*", "1"]);
  const markers = [...container.querySelectorAll(".react-flow__edge path[marker-start]")];
  expect(markers.map((path) => path.getAttribute("marker-start"))).toEqual([
    expect.stringContaining("triangle"),
    expect.stringContaining("diamond"),
  ]);
});

it("saves the dragged position and undoes it in one step", async () => {
  const container = await renderImported();
  const before = positionOf(await readSaved(), "Dog");
  await dragBy(container, "Dog", 120, 40);
  await expect.poll(async () => positionOf(await readSaved(), "Dog")).not.toEqual(before);
  await page.getByRole("button", { name: "元に戻す", exact: true }).click();
  await expect.poll(async () => positionOf(await readSaved(), "Dog")).toEqual(before);
});

it("deletes selected classes and their relations with the delete key", async () => {
  const container = await renderImported();
  await userEvent.click(nodeOf(container, "Dog").querySelector(".class-diagram-name")!);
  await userEvent.click(nodeOf(container, "Owner").querySelector(".class-diagram-name")!, {
    modifiers: ["Shift"],
  });
  await userEvent.keyboard("{Delete}");
  await expect.poll(() => readClassIds(container)).toEqual(["Animal"]);
  expect((await readSaved()).classModel?.relations).toHaveLength(0);
  await page.getByRole("button", { name: "元に戻す", exact: true }).click();
  await expect.poll(() => readClassIds(container)).toHaveLength(3);
});

it("connects two classes by dragging from a handle onto the other class", async () => {
  const container = await renderImported();
  const handle = nodeOf(container, "Dog").querySelector<HTMLElement>(".react-flow__handle-right")!;
  const from = handle.getBoundingClientRect();
  const to = nodeOf(container, "Owner").getBoundingClientRect();
  const init = (step: number): MouseEventInit => ({
    bubbles: true,
    button: 0,
    buttons: 1,
    cancelable: true,
    clientX: from.x + 4 + ((to.x + to.width / 2 - from.x - 4) * step) / 8,
    clientY: from.y + 4 + ((to.y + to.height / 2 - from.y - 4) * step) / 8,
    view: window,
  });
  handle.dispatchEvent(new MouseEvent("mousedown", init(0)));
  for (let step = 1; step <= 8; step += 1) {
    document.dispatchEvent(new MouseEvent("mousemove", init(step)));
    // oxlint-disable-next-line no-await-in-loop
    await nextFrame();
  }
  document.dispatchEvent(new MouseEvent("mouseup", init(8)));
  await expect
    .poll(async () => (await readSaved()).classModel?.relations.at(-1))
    .toMatchObject({ fromClassId: "Dog", toClassId: "Owner", type: "association" });
});

it("edits the selected class name and members on the canvas", async () => {
  const container = await renderImported();
  await userEvent.click(nodeOf(container, "Dog").querySelector(".class-diagram-name")!);
  const name = page.getByRole("textbox", { name: "クラス名" }).first();
  await name.fill("Puppy");
  await userEvent.keyboard("{Enter}");
  await page.getByRole("button", { name: "属性を追加" }).first().click();
  await expect
    .poll(async () => (await readSaved()).classModel?.classes.find((item) => item.id === "Dog"))
    .toMatchObject({ attributes: [expect.objectContaining({ name: "field1" })], name: "Puppy" });
});
