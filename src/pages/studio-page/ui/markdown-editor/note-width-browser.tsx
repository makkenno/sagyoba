import { MantineProvider } from "@mantine/core";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, onTestFinished } from "vite-plus/test";
import { page } from "vite-plus/test/browser/context";
import { setNoteWidth } from "../../model/note-width";
import { SettingsMenu } from "../settings-menu";
import { cleanUp, find, render } from "./markdown-editor-test-view";

afterEach(() => {
  cleanUp();
  setNoteWidth("normal");
});

function renderSettings() {
  const container = document.createElement("div");
  document.body.prepend(container);
  const root = createRoot(container);
  onTestFinished(() => {
    root.unmount();
    container.remove();
  });
  root.render(
    <MantineProvider>
      <SettingsMenu ai={undefined} />
    </MantineProvider>,
  );
}

it("widens the text of an open note to the whole pane from the settings, and back", async () => {
  const { container } = await render("折り返しが起きる長さの文を入れる。".repeat(20), 1100);
  renderSettings();
  const content = find(container, ".cm-content");
  const scroller = find(container, ".cm-scroller");
  const readSpace = () => scroller.clientWidth - content.offsetWidth;
  const normalSpace = readSpace();
  expect(normalSpace).toBeGreaterThan(300);

  await page.getByRole("button", { name: "設定" }).click();
  await page.getByText("画面いっぱい").click();
  await expect.poll(readSpace).toBe(0);
  expect(localStorage.getItem("sagyoba.note-width")).toBe('["full"]');

  await page.getByText("標準").click();
  await expect.poll(readSpace).toBe(normalSpace);
});
