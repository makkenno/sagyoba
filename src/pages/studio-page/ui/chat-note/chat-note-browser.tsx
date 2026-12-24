import { MantineProvider } from "@mantine/core";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it } from "vite-plus/test";
import { page } from "vite-plus/test/browser/context";
import { CommentLinesSchema, SyncedFileNameSchema } from "#shared/values.ts";
import { toComments } from "../../model/comments/comments";
import { ChatHeader } from "./chat-header";
import { ChatNote } from "./chat-note";
import "@mantine/core/styles.css";
import "../studio-page.css";

let cleanup = () => {};

beforeEach(async () => {
  await page.viewport(1200, 800);
});

afterEach(() => {
  cleanup();
});

const fileName = SyncedFileNameSchema.parse("相談.md");
/** 画面に収まらない長さの会話。 */
const longLog = [
  { by: "user", id: "t", text: "質問" },
  ...Array.from({ length: 30 }, (_, index) => ({ by: "ai", reply: "t", text: `返事${index}` })),
]
  .map((line) => `${JSON.stringify(line)}\n`)
  .join("");

/** 左右に並べた画面の、左に会話を出す。 */
function renderChat({ isSplit }: { readonly isSplit: boolean }) {
  const container = document.createElement("div");
  container.style.cssText = "display:grid;height:600px;width:1000px";
  document.body.append(container);
  const root = createRoot(container);
  root.render(
    <MantineProvider>
      <div className="canvas-panes" data-split={isSplit}>
        <div className="canvas-pane">
          <div className="canvas-pane-body">
            <ChatNote
              comments={toComments({
                ais: [],
                canSend: true,
                delayed: [],
                fileName,
                logs: new Map([[fileName, CommentLinesSchema.parse(longLog)]]),
                seenMessages: new Set(),
                unconfirmed: [],
              })}
              header={<ChatHeader title="相談" onRename={() => {}} />}
              title="相談"
            />
          </div>
        </div>
      </div>
    </MantineProvider>,
  );
  cleanup = () => {
    root.unmount();
    container.remove();
  };
  return container;
}

it.each([{ isSplit: false }, { isSplit: true }])(
  "keeps the message form in view below a long chat (split: $isSplit)",
  async ({ isSplit }) => {
    const container = renderChat({ isSplit });
    const input = page.getByRole("textbox", { name: "メッセージを書く" });
    await expect.element(input).toBeInTheDocument();
    const { bottom } = container.getBoundingClientRect();
    await expect
      .poll(() => input.element().getBoundingClientRect().bottom)
      .toBeLessThanOrEqual(bottom);
    // 入力欄は下の端に付く。
    const form = container.querySelector(".chat-note-form");
    expect(form?.getBoundingClientRect().bottom).toBeCloseTo(bottom, 0);
  },
);
