import { MantineProvider, Modal } from "@mantine/core";
import type { ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { expect, it } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser/context";
import { ActivePaneContext } from "../../model/active-pane-context";
import { ClipboardHarness } from "./flowchart-clipboard-browser";
import { sampleFlowchart } from "./sample-flowchart-fixture";
import "@mantine/core/styles.css";
import "../studio-page.css";

const nodeCount = sampleFlowchart.nodes.length;

it.each(["Control", "Meta"])(
  "selects every node with %s+A, without selecting the text of the page, then copies them",
  async (modifier) => {
    const canvas = await renderCanvas(<ClipboardHarness />);
    try {
      await canvas.clickEmptyPlace();
      const pressed = canvas.watchSelectAllKey();
      await userEvent.keyboard(`{${modifier}>}a{/${modifier}}`);
      await expect.poll(canvas.countSelected).toBe(nodeCount);
      expect(pressed.isBrowserStopped()).toBe(true);
      expect(getSelection()?.toString()).toBe("");
      expect(getComputedStyle(canvas.find(".canvas-panel")).outlineStyle).toBe("none");

      await userEvent.keyboard(`{${modifier}>}c{/${modifier}}`);
      await expect
        .element(page.getByText(`${nodeCount} 個のノードをコピーしました`, { exact: true }))
        .toBeVisible();
    } finally {
      canvas.cleanUp();
    }
  },
);

it("selects every node right after the diagram is opened, and when a line or a group was selected", async () => {
  const canvas = await renderCanvas(<ClipboardHarness />);
  try {
    await userEvent.keyboard("{Meta>}a{/Meta}");
    await expect.poll(canvas.countSelected).toBe(nodeCount);

    canvas
      .find(".react-flow__edge[data-id='edge_1']")
      .dispatchEvent(new MouseEvent("click", { bubbles: true }));
    await expect.poll(canvas.countSelected).toBe(0);
    await userEvent.keyboard("{Meta>}a{/Meta}");
    await expect.poll(canvas.countSelected).toBe(nodeCount);
    expect(canvas.container.querySelector(".react-flow__edge.selected")).toBeNull();

    await userEvent.click(canvas.find(".react-flow__node[data-id='node_3']"));
    await expect.poll(canvas.countSelected).toBe(1);
    await page.getByRole("button", { name: "グループにする", exact: true }).click();
    await userEvent.keyboard("{Escape}");
    await expect.poll(canvas.countSelected).toBe(0);
    await userEvent.keyboard("{Meta>}a{/Meta}");
    await expect.poll(canvas.countSelected).toBe(nodeCount);
  } finally {
    canvas.cleanUp();
  }
});

it("moves every node together after selecting all of them", async () => {
  const canvas = await renderCanvas(<ClipboardHarness />);
  try {
    await userEvent.keyboard("{Meta>}a{/Meta}");
    await expect.poll(canvas.countSelected).toBe(nodeCount);
    const before = canvas.readNodePlaces();
    const node = canvas.find(".react-flow__node[data-id='node_1']");
    await userEvent.dragAndDrop(node, node, {
      force: true,
      steps: 10,
      sourcePosition: { x: 20, y: 20 },
      targetPosition: { x: 60, y: 50 },
    });
    await expect.poll(canvas.readNodePlaces).not.toEqual(before);
    const moves = canvas
      .readNodePlaces()
      .map(({ x, y }, index) => `${x - before[index].x},${y - before[index].y}`);
    expect(moves).toHaveLength(nodeCount);
    expect(new Set(moves).size).toBe(1);
  } finally {
    canvas.cleanUp();
  }
});

it("selects the text, not the nodes, while writing the name of a node", async () => {
  const canvas = await renderCanvas(<ClipboardHarness />);
  try {
    await userEvent.dblClick(canvas.find(".react-flow__node[data-id='node_1']"));
    await expect.poll(() => canvas.container.querySelector(".flow-node textarea")).not.toBeNull();
    const input = canvas.find(".flow-node textarea");
    expect(await pressSelectAll()).toEqual({ isBrowserStopped: false });
    expect(document.activeElement).toBe(input);
    expect(canvas.countSelected()).toBeLessThan(nodeCount);
  } finally {
    canvas.cleanUp();
  }
});

it("leaves the key alone in the pane that is not active", async () => {
  const canvas = await renderCanvas(
    <ActivePaneContext value={false}>
      <ClipboardHarness />
    </ActivePaneContext>,
  );
  try {
    expect(await pressSelectAll()).toEqual({ isBrowserStopped: false });
    expect(canvas.countSelected()).toBe(0);
  } finally {
    canvas.cleanUp();
  }
});

it("leaves the key alone while a dialog is open over the diagram", async () => {
  const canvas = await renderCanvas(
    <>
      <ClipboardHarness />
      <Modal opened title="設定" onClose={() => {}} />
    </>,
  );
  try {
    await expect.poll(() => document.querySelector("[role='dialog'] :focus")).not.toBeNull();
    expect(await pressSelectAll()).toEqual({ isBrowserStopped: false });
    expect(canvas.countSelected()).toBe(0);
  } finally {
    canvas.cleanUp();
  }
});

async function pressSelectAll() {
  const pressed = watchSelectAllKey();
  await userEvent.keyboard("{Meta>}a{/Meta}");
  await expect.poll(pressed.isPressed).toBe(true);
  return { isBrowserStopped: pressed.isBrowserStopped() };
}

async function renderCanvas(content: ReactNode) {
  await page.viewport(1200, 900);
  const container = document.createElement("div");
  container.style.cssText =
    "height:720px;width:1100px;position:relative;display:flex;flex-direction:column";
  document.body.append(container);
  const root = createRoot(container);
  root.render(<MantineProvider>{content}</MantineProvider>);
  const find = (selector: string): HTMLElement => {
    const element = container.querySelector<HTMLElement>(selector);
    if (element === null) throw new TypeError(`Missing ${selector}`);
    return element;
  };
  const findNodes = () => [
    ...container.querySelectorAll<HTMLElement>(".react-flow__node-flow-node"),
  ];
  await expect.poll(() => findNodes().length).toBe(nodeCount);
  return {
    cleanUp: () => {
      root.unmount();
      container.remove();
    },
    clickEmptyPlace: () =>
      userEvent.click(find(".react-flow__pane"), { position: { x: 60, y: 360 } }),
    container,
    countSelected: () => container.querySelectorAll(".flow-node-selected").length,
    find,
    readNodePlaces: () =>
      findNodes().map((node) => {
        const { m41, m42 } = new DOMMatrix(getComputedStyle(node).transform);
        return { x: Math.round(m41), y: Math.round(m42) };
      }),
    watchSelectAllKey,
  };
}

/** 次に押した A のキーで、ブラウザの「すべてを選択」が止められたかを調べる。 */
function watchSelectAllKey() {
  let pressed: KeyboardEvent | undefined;
  const watch = (event: KeyboardEvent) => {
    if (event.key.toLowerCase() !== "a") return;
    pressed = event;
    window.removeEventListener("keydown", watch);
  };
  window.addEventListener("keydown", watch);
  return {
    isBrowserStopped: () => pressed?.defaultPrevented === true,
    isPressed: () => pressed !== undefined,
  };
}
