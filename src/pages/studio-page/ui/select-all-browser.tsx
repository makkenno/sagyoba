import { MantineProvider } from "@mantine/core";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser/context";
import { createIndexedDbFileRepository } from "../../../entities/flowchart";
import { StudioPage } from "./studio-page";
import "@mantine/core/styles.css";
import "./studio-page.css";

/** フローチャートのほかの図でも、⌘/Ctrl+A で図のものをすべて選べることを確かめる。 */

const classCase = {
  boxCount: 4,
  boxes: ".class-node, .class-note",
  edit: { field: ".class-note textarea", open: ".class-note" },
  kind: "class",
  line: ".react-flow__edge",
  source: `classDiagram
  namespace Zoo {
    class Animal
    class Dog
  }
  class Owner
  Animal <|-- Dog
  note for Owner "飼い主"`,
};

const erCase = {
  boxCount: 3,
  boxes: ".er-entity-node",
  edit: { field: ".er-entity-node input", open: ".er-entity-node" },
  kind: "ER",
  line: ".react-flow__edge",
  source: `erDiagram
  CUSTOMER ||--o{ ORDER : places
  PRODUCT`,
};

const stateCase = {
  boxCount: 4,
  boxes: ".state-node",
  edit: { field: ".state-node input, .state-node textarea", open: ".state-node" },
  kind: "state",
  line: ".react-flow__edge",
  source: `stateDiagram-v2
  state "待機" as Idle
  state "作業" as Work {
    state "編集中" as Editing
    state "確認" as Review
    Editing --> Review
  }
  state "完了" as Done
  Idle --> Work
  Work --> Done`,
};

const boxCases = [classCase, erCase, stateCase];

const sequenceSource = `sequenceDiagram
  participant A as 利用者
  participant B as 画面
  A->>B: 開く
  Note over A: メモ
  alt 成功
    B-->>A: 表示
  else 失敗
    B-->>A: エラー
  end`;

const repository = createIndexedDbFileRepository();
let cleanup = () => {};

beforeEach(async () => {
  await page.viewport(1400, 900);
  const summaries = await repository.list();
  await Promise.all(summaries.map((summary) => repository.delete(summary.id)));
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
});

afterEach(() => {
  cleanup();
});

describe.each(boxCases)("$kind diagram", ({ boxCount, boxes, edit, line, source }) => {
  it.each(["Control", "Meta"])(
    "selects every box with %s+A, without selecting the text of the page",
    async (modifier) => {
      await importDiagram(source, boxes, boxCount);
      const pressed = await pressSelectAll(modifier);
      await expect.poll(() => countSelected(boxes)).toBe(boxCount);
      expect(pressed.defaultPrevented).toBe(true);
      expect(getSelection()?.toString()).toBe("");
      expect(getComputedStyle(find(".canvas-panel")).outlineStyle).toBe("none");
    },
  );

  it("replaces a selected line, and removes every box with one Delete", async () => {
    await importDiagram(source, boxes, boxCount);
    await expect.poll(() => document.querySelector(line)).not.toBeNull();
    find(line).dispatchEvent(new MouseEvent("click", { bubbles: true }));
    await expect.poll(() => document.querySelector(`${line}.selected`)).not.toBeNull();
    await pressSelectAll();
    await expect.poll(() => countSelected(boxes)).toBe(boxCount);
    expect(document.querySelector(`${line}.selected`)).toBeNull();

    await userEvent.keyboard("{Delete}");
    await expect.poll(() => document.querySelectorAll(boxes).length).toBe(0);
  });

  it("selects the text, not the boxes, while writing in a box", async () => {
    await importDiagram(source, boxes, boxCount);
    await userEvent.dblClick(find(edit.open));
    await expect.poll(() => document.activeElement?.matches(edit.field)).toBe(true);
    const field = document.activeElement;
    const pressed = await pressSelectAll();
    expect(pressed.defaultPrevented).toBe(false);
    expect(document.activeElement).toBe(field);
    expect(countSelected(boxes)).toBeLessThan(boxCount);
  });
});

it("copies every state right after selecting them", async () => {
  await importDiagram(stateCase.source, stateCase.boxes, stateCase.boxCount);
  await pressSelectAll();
  await expect.poll(() => countSelected(stateCase.boxes)).toBe(stateCase.boxCount);
  await userEvent.keyboard("{Meta>}c{/Meta}");
  await expect
    .element(page.getByText(`${stateCase.boxCount} 個の状態をコピーしました`, { exact: true }))
    .toBeVisible();
});

describe("sequence diagram", () => {
  const participants = ".sequence-participant-node-top";
  const parts = [participants, ".sequence-message", ".sequence-note", ".sequence-fragment"];
  const countParts = () => parts.map((part) => document.querySelectorAll(part).length);
  const readSelectedCounts = () => parts.map((part) => countSelected(part));

  it.each(["Control", "Meta"])(
    "selects the participants, messages, notes and frames with %s+A",
    async (modifier) => {
      await importDiagram(sequenceSource, participants, 2);
      const pressed = await pressSelectAll(modifier);
      await expect.poll(readSelectedCounts).toEqual([2, 3, 1, 1]);
      expect(pressed.defaultPrevented).toBe(true);
      expect(getSelection()?.toString()).toBe("");
      await expect.element(page.getByText("7 個を選択中", { exact: true })).toBeVisible();

      await userEvent.keyboard("{Escape}");
      await expect.poll(readSelectedCounts).toEqual([0, 0, 0, 0]);
    },
  );

  it("removes everything selected with one Delete, and brings it back with one undo", async () => {
    // 参加者は2人より少なくできないので、左の2人が残る。
    const source = sequenceSource.replace("  A->>B", "  participant C as 保存先\n  A->>B");
    await importDiagram(source, participants, 3);
    await pressSelectAll();
    await expect.poll(readSelectedCounts).toEqual([3, 3, 1, 1]);

    await userEvent.keyboard("{Delete}");
    await expect.poll(countParts).toEqual([2, 0, 0, 0]);
    expect(readSelectedCounts()).toEqual([0, 0, 0, 0]);
    expect([...document.querySelectorAll(participants)].map((node) => node.textContent)).toEqual([
      "利用者",
      "画面",
    ]);

    await userEvent.keyboard("{Meta>}z{/Meta}");
    await expect.poll(countParts).toEqual([3, 3, 1, 1]);
  });

  it("selects the text, not the diagram, while writing the name of a participant", async () => {
    await importDiagram(sequenceSource, participants, 2);
    await userEvent.dblClick(find(participants));
    await expect.poll(() => document.activeElement?.matches("input, textarea")).toBe(true);
    const pressed = await pressSelectAll();
    expect(pressed.defaultPrevented).toBe(false);
    expect(countSelected(participants)).toBeLessThan(2);
  });
});

async function importDiagram(source: string, boxes: string, boxCount: number) {
  await page.getByRole("button", { name: "Mermaid からインポート", exact: true }).click();
  await page.getByRole("textbox", { name: "Mermaid コード", exact: true }).fill(source);
  await page.getByRole("button", { name: "インポート", exact: true }).click();
  await expect.element(page.getByRole("dialog")).not.toBeInTheDocument();
  await expect.poll(() => document.querySelectorAll(boxes).length).toBe(boxCount);
}

/** ⌘/Ctrl+A を押し、そのキーのイベントを返す。 */
async function pressSelectAll(modifier = "Meta"): Promise<KeyboardEvent> {
  const pressed: KeyboardEvent[] = [];
  const watch = (event: KeyboardEvent) => {
    if (event.key.toLowerCase() === "a") pressed.push(event);
  };
  // 文字の入力欄は、キーを window まで届けないことがあるので、先に受け取る。
  window.addEventListener("keydown", watch, { capture: true });
  await userEvent.keyboard(`{${modifier}>}a{/${modifier}}`);
  await expect.poll(() => pressed.length).toBe(1);
  window.removeEventListener("keydown", watch, { capture: true });
  return pressed[0];
}

function countSelected(selector: string): number {
  return [...document.querySelectorAll(selector)].filter(
    (element) =>
      element.matches(".is-selected, .state-node-selected") ||
      element.closest(".react-flow__node.selected") !== null,
  ).length;
}

function find(selector: string): HTMLElement {
  const element = document.querySelector<HTMLElement>(selector);
  if (element === null) throw new TypeError(`Missing ${selector}`);
  return element;
}
