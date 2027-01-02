import { MantineProvider } from "@mantine/core";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser/context";
import { KanbanBoard } from "./kanban-board";
import "@mantine/core/styles.css";
import "../studio-page.css";

let cleanup = () => {};
afterEach(() => {
  cleanup();
});

async function render(text: string) {
  await page.viewport(1200, 800);
  const container = document.createElement("div");
  container.style.cssText = "display:grid;height:700px;width:1100px";
  document.body.append(container);
  const root = createRoot(container);
  let current = text;
  const draw = () => {
    root.render(
      <MantineProvider>
        <KanbanBoard
          document={{ text: current, title: "開発" }}
          onEdit={async (edit) => {
            await Promise.resolve();
            current = edit(current);
            draw();
          }}
          onOpenFile={() => false}
        />
      </MantineProvider>,
    );
  };
  draw();
  cleanup = () => {
    root.unmount();
    container.remove();
  };
  await expect.element(findColumn("未着手")).toBeVisible();
  return { readSaved: () => current };
}

const findColumn = (title: string) => page.getByRole("region", { name: title });
const findCard = (title: string) =>
  page.elementLocator(document.querySelector(`[data-card-id="${title}#0"]`) ?? document.body);

const filtered =
  "# 開発\n\n<!-- sagyoba-mode: kanban -->\n\n## 未着手\n\n- [ ] 検索\n  速くする\n- [ ] 画面\n- [ ] 検索の印\n- [ ] 公開\n\n## 完了\n\n- [x] 印刷\n";
const filterInput = page.getByRole("textbox", { name: "カードを絞り込む" });
const readShownCards = () =>
  [...document.querySelectorAll<HTMLElement>("[data-card-id]")].map(
    ({ dataset }) => dataset.cardId,
  );

it("leaves only the cards that have the words, without changing the file", async () => {
  const { readSaved } = await render(filtered);
  await filterInput.fill("検索");
  await expect.poll(readShownCards).toEqual(["検索#0", "検索の印#0"]);
  await expect.element(page.getByText("2件 / 全5件")).toBeVisible();
  // 列は残し、隠れたカードがあることを数で示す。
  await expect.element(findColumn("完了").getByText("0 / 1")).toBeVisible();
  await filterInput.fill("速く 検索");
  await expect.poll(readShownCards).toEqual(["検索#0"]);
  await page.getByRole("button", { name: "すべてのカードを表示" }).click();
  await expect.poll(readShownCards).toHaveLength(5);
  await expect.element(filterInput).toHaveValue("");
  expect(readSaved()).toBe(filtered);
});

it("moves a card next to the one shown beside it while cards are hidden", async () => {
  const { readSaved } = await render(filtered);
  await filterInput.fill("検索");
  await expect.poll(readShownCards).toHaveLength(2);
  await page.getByRole("button", { name: "「検索」の操作" }).click();
  await page.getByRole("menuitem", { name: "下へ" }).click();
  await expect
    .poll(readSaved)
    .toContain("- [ ] 画面\n- [ ] 検索の印\n- [ ] 検索\n  速くする\n- [ ] 公開\n");
});

it("keeps the file when the last shown card is dropped where it was", async () => {
  const { readSaved } = await render(filtered);
  await filterInput.fill("検索");
  await expect.poll(readShownCards).toHaveLength(2);
  const { height } = findColumn("未着手").element().getBoundingClientRect();
  await userEvent.dragAndDrop(findCard("検索の印"), findColumn("未着手"), {
    targetPosition: { x: 40, y: height - 12 },
  });
  await expect.poll(() => document.querySelector("[data-dragged=true]")).toBeNull();
  expect(readSaved()).toBe(filtered);
  await userEvent.dragAndDrop(findCard("検索"), findColumn("未着手"), {
    targetPosition: { x: 40, y: height - 12 },
  });
  await expect
    .poll(readSaved)
    .toContain("- [ ] 画面\n- [ ] 検索の印\n- [ ] 検索\n  速くする\n- [ ] 公開\n");
});

it("keeps the file when a card is dropped right above the next shown one", async () => {
  const { readSaved } = await render(filtered);
  await filterInput.fill("検索");
  await expect.poll(readShownCards).toHaveLength(2);
  // 間の「画面」は隠れている。見た目の順が変わらないなら、越えさせない。
  await userEvent.dragAndDrop(findCard("検索"), findCard("検索の印"), {
    targetPosition: { x: 40, y: 8 },
  });
  await expect.poll(() => document.querySelector("[data-dragged=true]")).toBeNull();
  expect(readSaved()).toBe(filtered);
  await userEvent.dragAndDrop(findCard("検索の印"), findCard("検索"), {
    targetPosition: { x: 40, y: 8 },
  });
  await expect.poll(readSaved).toContain("- [ ] 検索の印\n- [ ] 検索\n  速くする\n- [ ] 画面\n");
});

it("shows every card when a new one would be hidden", async () => {
  await render(filtered);
  await filterInput.fill("検索");
  await page.getByRole("button", { name: "「完了」にカードを追加" }).click();
  const input = page.getByRole("textbox", { name: "カードの内容" });
  await input.fill("検索の速さ");
  await userEvent.keyboard("{Enter}");
  await expect.poll(readShownCards).toEqual(["検索#0", "検索の印#0", "検索の速さ#0"]);
  await input.fill("別の話");
  await userEvent.keyboard("{Enter}");
  await expect.poll(readShownCards).toContain("別の話#0");
  await expect.element(filterInput).toHaveValue("");
});
