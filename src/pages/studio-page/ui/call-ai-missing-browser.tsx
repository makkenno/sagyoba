import { MantineProvider } from "@mantine/core";
import { createRoot } from "react-dom/client";
import { expect, it } from "vite-plus/test";
import { page } from "vite-plus/test/browser/context";
import { NoAiToCall } from "./call-ai";
import "@mantine/core/styles.css";

it("says why no AI can be called when none is found on this computer", async () => {
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  root.render(
    <MantineProvider>
      <NoAiToCall />
    </MantineProvider>,
  );
  await expect.element(page.getByRole("heading", { name: "新しい AI を呼ぶ" })).toBeVisible();
  await expect
    .element(page.getByText(/コマンド（claude、codex、agy）が見つかりませんでした/u))
    .toBeVisible();
  root.unmount();
  container.remove();
});
