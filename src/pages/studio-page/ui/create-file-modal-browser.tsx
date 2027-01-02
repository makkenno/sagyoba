import { MantineProvider } from "@mantine/core";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vite-plus/test";
import { page, userEvent } from "vite-plus/test/browser/context";
import type { FlowchartCreationInput } from "../model/flowchart-editor/flowchart-creation-options";
import { CreateFileModal } from "./create-file-modal";
import "@mantine/core/styles.css";
import "./studio-page.css";

let cleanup = () => {};

afterEach(() => {
  cleanup();
});

function renderModal(isConnected: boolean) {
  const onCreateFile = vi.fn<(input: FlowchartCreationInput) => void>();
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  root.render(
    <MantineProvider>
      <CreateFileModal
        opened
        isConnected={isConnected}
        onClose={() => {}}
        onCreateFile={onCreateFile}
      />
    </MantineProvider>,
  );
  cleanup = () => {
    root.unmount();
    container.remove();
  };
  return onCreateFile;
}

/** 「作成」が、ダイアログの下の端からはみ出した高さ。 */
function readHiddenHeight() {
  const dialog = document.querySelector(".mantine-Modal-content");
  const bottom = dialog?.getBoundingClientRect().bottom ?? 0;
  return create().element().getBoundingClientRect().bottom - bottom;
}

const option = () => page.getByRole("radio", { name: "説明ページ（HTML）", exact: true });
const field = () => page.getByRole("textbox", { name: "何を説明してほしいですか" });
const create = () => page.getByRole("button", { name: "作成", exact: true });

it("asks what to explain instead of a title, and passes the text to AI", async () => {
  await page.viewport(1400, 900);
  const onCreateFile = renderModal(true);
  await option().click();
  await expect.element(page.getByRole("textbox", { name: "タイトル" })).not.toBeInTheDocument();
  await expect
    .poll(() => document.querySelector(".create-diagram-preview")?.textContent)
    .toContain("取り寄せには3日かかります。");

  // 書くまでは作れない。ダブルクリックでも、空白だけでも同じ。
  await option().dblClick();
  await field().fill("  ");
  await expect.element(create()).toBeDisabled();
  await field().fill("注文の流れ");
  // Enter は改行で、作成にはならない。
  await userEvent.keyboard("{Enter}在庫も");
  await expect.element(field()).toHaveValue("注文の流れ\n在庫も");
  expect(onCreateFile).not.toHaveBeenCalled();

  await create().click();
  expect(onCreateFile).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({
      explanation: "注文の流れ\n在庫も",
      pullRequest: undefined,
      templateId: "explanation-page",
    }),
  );
});

it("does not pass the explanation when another kind is chosen after writing it", async () => {
  await page.viewport(1400, 900);
  const onCreateFile = renderModal(true);
  await option().click();
  await field().fill("注文の流れ");
  await page.getByRole("radio", { name: "カンバン", exact: true }).click();
  await create().click();
  expect(onCreateFile).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({ explanation: undefined, templateId: "kanban" }),
  );
});

it("needs a connection to ask AI for the page", async () => {
  await page.viewport(390, 664);
  renderModal(false);
  await option().click();
  await field().fill("注文の流れ");
  await expect.element(page.getByText("つながっていないため、AI に頼めません。")).toBeVisible();
  await expect.element(create()).toBeDisabled();
});

it("keeps the create button in view on a low screen while a long text is written", async () => {
  await page.viewport(1280, 720);
  renderModal(true);
  await option().click();
  await field().fill("1\n2\n3\n4\n5\n6");
  await expect.element(field()).toHaveValue("1\n2\n3\n4\n5\n6");
  await expect.poll(readHiddenHeight).toBeLessThanOrEqual(0);
});
