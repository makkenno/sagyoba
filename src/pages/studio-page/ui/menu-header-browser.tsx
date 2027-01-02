import { MantineProvider } from "@mantine/core";
import { createRoot } from "react-dom/client";
import { expect, it, onTestFinished } from "vite-plus/test";
import { page } from "vite-plus/test/browser/context";
import { defaultAiCallLimit } from "#shared/ai-settings.ts";
import { AiInstructionsSchema, FolderPathSchema } from "#shared/values.ts";
import { MenuHeader, type MenuAiProps } from "./menu-header";
import "@mantine/core/styles.css";
import "./panel.css";
import "./studio-page.css";

const work = FolderPathSchema.parse("/work");
const ai: MenuAiProps = {
  calls: {
    allowedFolders: [work],
    folder: work,
    kinds: ["claude"],
    limit: defaultAiCallLimit,
    models: { claude: [], codex: [], gemini: [] },
    names: [],
    settings: [],
  },
  delayedComments: [],
  directory: work,
  instructions: AiInstructionsSchema.parse(""),
  onCall: () => {},
  onChangeFolder: () => {},
  onChangeInstructions: () => {},
  onChangeLimit: () => {},
  onChangeTrash: () => {},
  onRequestTrashFile: () => {},
  onCheckUpdate: () => {},
  onDismiss: () => {},
  onUpdate: () => {},
  presence: [],
  update: undefined,
};

/** メニューと同じ余白の枠に、ボタンが一番多い状態で出す。 */
async function render(width: number) {
  const container = document.createElement("div");
  container.style.width = `${width}px`;
  document.body.append(container);
  const root = createRoot(container);
  onTestFinished(() => {
    root.unmount();
    container.remove();
  });
  root.render(
    <MantineProvider>
      <div className="app-panel">
        <MenuHeader
          ai={ai}
          notifications={{
            held: [],
            messages: [],
            onOpen: () => {},
            onOpenRuns: () => {},
            onReadAll: () => {},
            runs: [],
          }}
          schedules={{ isRunning: false, open: () => {} }}
          onClose={undefined}
        />
      </div>
    </MantineProvider>,
  );
  const title = page.getByRole("heading", { name: "Sagyoba" });
  await expect.element(title).toBeVisible();
  return title.element();
}

/** 名前の文字が、見える範囲に出ているか。 */
function isNameShown(title: Element): boolean {
  const name = title.querySelector(".app-title-name")?.getBoundingClientRect();
  return name !== undefined && name.top < title.getBoundingClientRect().bottom;
}

it("shows the app name at the default width of the menu", async () => {
  expect(isNameShown(await render(252))).toBe(true);
});

it("leaves only the character when the name would run into the buttons", async () => {
  const title = await render(200);
  expect(isNameShown(title)).toBe(false);
  const bell = page.getByRole("button", { name: "通知" }).element().getBoundingClientRect();
  const character = title.querySelector(".app-character")?.getBoundingClientRect();
  expect(character?.right).toBeLessThanOrEqual(bell.left);
  // はみ出した文字が、ボタンの上に描かれない。
  expect(getComputedStyle(title).overflow).toBe("hidden");
  expect(title.getBoundingClientRect().right).toBeLessThanOrEqual(bell.left);
});
