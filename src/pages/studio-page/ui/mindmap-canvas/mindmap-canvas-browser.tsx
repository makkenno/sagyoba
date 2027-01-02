import { MantineProvider } from "@mantine/core";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser/context";
import {
  createIndexedDbFileRepository,
  generateDiagramMermaid,
} from "../../../../entities/flowchart";
import { StudioPage } from "../studio-page";
import "@mantine/core/styles.css";
import "../studio-page.css";

/** マインドマップの主な操作を、ユーザーと同じ操作で確かめる。 */

const repository = createIndexedDbFileRepository();
const source = "mindmap\n  カフェ\n    メニュー\n      ゆず茶\n    お店";

let cleanup = () => {};

beforeEach(async () => {
  await page.viewport(1400, 900);
  const summaries = await repository.list();
  await Promise.all(summaries.map((summary) => repository.delete(summary.id)));
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

async function renderImported() {
  const container = document.createElement("div");
  container.style.cssText = "height:100vh;width:100vw;display:grid";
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
  await expect.poll(readLabels).toEqual(["カフェ", "メニュー", "ゆず茶", "お店"]);
  await expect.poll(() => document.querySelectorAll(".react-flow__edge-path").length).toBe(3);
}

async function readText(): Promise<string> {
  const [summary] = await repository.list();
  const diagram = summary === undefined ? undefined : await repository.get(summary.id);
  if (diagram?.type !== "mindmap") throw new Error("no mindmap");
  return generateDiagramMermaid(diagram);
}

function readLabels(): readonly string[] {
  return [...document.querySelectorAll(".mindmap-branch > span")].map(
    (element) => element.textContent,
  );
}

function branchOf(label: string) {
  return page.elementLocator(findBranch(label));
}

function findBranch(label: string): HTMLElement {
  const found = [...document.querySelectorAll<HTMLElement>(".mindmap-branch")].find(
    (element) => element.textContent === label,
  );
  if (found === undefined) throw new Error(`${label} is not on the canvas`);
  return found;
}

function readSelected(): string | undefined {
  return document.querySelector(".mindmap-branch[data-selected='true']")?.textContent;
}

function readPrompt(): string | undefined {
  return document.querySelector<HTMLElement>(".element-prompt")?.dataset.anchor;
}

const input = () => page.getByRole("textbox", { name: "枝の言葉" });

it("Tab で子、Enter で隣を足し、待たずに続けて書ける", async () => {
  await renderImported();
  await branchOf("お店").click();
  await userEvent.keyboard("{Tab}席を増やす{Tab}窓側{Enter}{Enter}奥{Enter}");
  await expect
    .poll(readText)
    .toBe(
      "mindmap\n  カフェ\n    メニュー\n      ゆず茶\n    お店\n      席を増やす\n        窓側\n        奥",
    );
  await expect.poll(readSelected).toBe("奥");
  await expect.element(input()).not.toBeInTheDocument();
});

it("書いているあいだは、元の枝を選んだままにしない", async () => {
  await renderImported();
  await branchOf("お店").click();
  await expect.poll(readSelected).toBe("お店");
  await userEvent.keyboard("{Tab}");
  await expect.element(input()).toHaveFocus();
  await expect.poll(readSelected).toBeUndefined();
  expect(document.querySelector(".element-prompt")).toBeNull();
});

it("変換を決める Enter では、書き終えない", async () => {
  await renderImported();
  await branchOf("お店").click();
  await userEvent.keyboard("{Tab}");
  await input().fill("せき");
  const element = input().element();
  element.dispatchEvent(
    new KeyboardEvent("keydown", {
      bubbles: true,
      cancelable: true,
      isComposing: true,
      key: "Enter",
    }),
  );
  await expect.element(input()).toHaveValue("せき");
  await userEvent.keyboard("{Enter}");
  await expect.poll(readText).toContain("    お店\n      せき");
});

it("何も書かずに終えるか Escape を押すと、枝を足さずに元の枝へ戻る", async () => {
  await renderImported();
  const before = await readText();
  await branchOf("お店").click();
  await userEvent.keyboard("{Tab}{Enter}");
  await expect.poll(readSelected).toBe("お店");
  await userEvent.keyboard("{Enter}書きかけ{Escape}");
  await expect.poll(readSelected).toBe("お店");
  expect(readLabels()).toHaveLength(4);
  expect(await readText()).toBe(before);
});

it("枝を消すと下の枝も消え、1回で元に戻せる", async () => {
  await renderImported();
  await branchOf("メニュー").click();
  await userEvent.keyboard("{Delete}");
  await expect.poll(readText).toBe("mindmap\n  カフェ\n    お店");
  await expect.poll(readSelected).toBe("カフェ");
  await page.getByRole("button", { name: "元に戻す", exact: true }).click();
  await expect.poll(readText).toBe(source);
});

it("中心は消せず、隣にも足せない", async () => {
  await renderImported();
  await branchOf("カフェ").click();
  await userEvent.keyboard("{Delete}{Enter}");
  await expect.element(page.getByRole("button", { name: "隣に足す" })).toBeDisabled();
  await expect.element(input()).not.toBeInTheDocument();
  expect(await readText()).toBe(source);
});

it("ダブルクリックと F2 で、枝の文を書き直せる", async () => {
  await renderImported();
  await branchOf("お店").dblClick();
  await input().fill("店内");
  await userEvent.keyboard("{Enter}{F2}");
  await expect.element(input()).toHaveValue("店内");
  await userEvent.keyboard("広い店内{Enter}");
  await expect.poll(readText).toBe(source.replace("お店", "広い店内"));
});

it("矢印キーで、つながった枝と、同じ深さの枝を選べる", async () => {
  await renderImported();
  await branchOf("カフェ").click();
  await userEvent.keyboard("{ArrowRight}");
  await expect.poll(readSelected).toBe("メニュー");
  await userEvent.keyboard("{ArrowDown}");
  await expect.poll(readSelected).toBe("お店");
  await expect.poll(readPrompt).toBe(findBranch("お店").dataset.mindmapBranchId);
  await userEvent.keyboard("{ArrowLeft}");
  await expect.poll(readSelected).toBe("カフェ");
});

it("枝を選んでいないときの Tab は、ふだんどおりに使える", async () => {
  await renderImported();
  await userEvent.keyboard("{Tab}");
  await expect.element(input()).not.toBeInTheDocument();
});

it("スマホでは、下のボタンで子と隣を足せる", async () => {
  const matchMedia = window.matchMedia.bind(window);
  vi.spyOn(window, "matchMedia").mockImplementation((query) =>
    matchMedia(query.replace("(pointer: coarse)", "(min-width: 0px)")),
  );
  await renderImported();
  await page.viewport(390, 780);
  await branchOf("お店").click();
  const bar = page.getByRole("toolbar", { name: "選んだものの操作" });
  await bar.getByRole("button", { name: "子を足す" }).click();
  await input().fill("席");
  await bar.getByRole("button", { name: "隣に足す" }).click();
  await input().fill("庭");
  await userEvent.keyboard("{Enter}");
  await expect.poll(readText).toContain("    お店\n      席\n      庭");
});
