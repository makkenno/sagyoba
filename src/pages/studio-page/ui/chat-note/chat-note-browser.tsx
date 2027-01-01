import { MantineProvider } from "@mantine/core";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vite-plus/test";
import { page } from "vite-plus/test/browser/context";
import { CommentLinesSchema, SyncedFileNameSchema } from "#shared/values.ts";
import { toComments } from "../../model/comments/comments";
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
const toLog = (replies: number) =>
  [
    { by: "user", id: "t", text: "質問" },
    ...Array.from({ length: replies }, (_, index) => ({
      by: "ai",
      reply: "t",
      text: `**返事**${index}`,
    })),
  ]
    .map((line) => `${JSON.stringify(line)}\n`)
    .join("");

/** 返事が30件あると、画面に収まらない長さの会話になる。 */
function renderChat({ replies = 30, width = 1000 } = {}) {
  const container = document.createElement("div");
  container.style.cssText = `display:grid;height:600px;width:${width}px`;
  document.body.append(container);
  const root = createRoot(container);
  root.render(
    <MantineProvider>
      <div className="canvas-panes" data-split={false}>
        <div className="canvas-pane">
          <div className="canvas-pane-body">
            <ChatNote
              comments={toComments({
                ais: [],
                interrupted: [],
                canSend: true,
                delayed: [],
                reviewDrafts: [],
                fileName,
                logs: new Map([[fileName, CommentLinesSchema.parse(toLog(replies))]]),
                seenMessages: new Set(),
                unconfirmed: [],
              })}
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

it("keeps the message form in view below a long chat", async () => {
  const container = renderChat();
  const input = page.getByRole("textbox", { name: "メッセージを書く" });
  await expect.element(input).toBeInTheDocument();
  const { bottom } = container.getBoundingClientRect();
  await expect
    .poll(() => input.element().getBoundingClientRect().bottom)
    .toBeLessThanOrEqual(bottom);
  // 入力欄は下の端に付く。
  const form = container.querySelector(".chat-note-form");
  expect(form?.getBoundingClientRect().bottom).toBeCloseTo(bottom, 0);
});

it("copies one message as it was written", async () => {
  const writeText = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue();
  renderChat();
  const message = page.getByRole("listitem").filter({ hasText: "返事29" });
  await message.getByRole("button", { name: "メッセージをコピー" }).click();
  expect(writeText).toHaveBeenCalledExactlyOnceWith("**返事**29");
  await expect.element(message.getByRole("button", { name: "コピーしました。" })).toBeVisible();
  writeText.mockRestore();
});

function find(container: HTMLElement, selector: string): HTMLElement {
  const element = container.querySelector<HTMLElement>(selector);
  if (element === null) throw new Error(`${selector} がない`);
  return element;
}

function readEdges(element: HTMLElement) {
  const { left, right } = element.getBoundingClientRect();
  return { left, right };
}

it.each([
  { isLong: true, name: "a long chat", replies: 30, viewport: 1200, width: 700 },
  { isLong: false, name: "a short chat", replies: 1, viewport: 1200, width: 700 },
  { isLong: true, name: "a long chat in a wide pane", replies: 30, viewport: 1200, width: 1000 },
  { isLong: true, name: "a long chat in a narrow window", replies: 30, viewport: 390, width: 390 },
])("lines up the messages and the form in $name", async ({ isLong, replies, viewport, width }) => {
  await page.viewport(viewport, 800);
  const container = renderChat({ replies, width });
  await expect.poll(() => container.querySelectorAll(".comment-message").length).toBe(replies + 1);
  const messages = find(container, ".chat-note-messages");
  expect(messages.scrollHeight > messages.clientHeight).toBe(isLong);
  // ずれを見つけるには、Mac の設定で、スクロールバーを「常に表示」にしておく。
  expect(messages.clientWidth).toBeLessThan(messages.offsetWidth);
  expect(readEdges(find(container, ".comment-messages"))).toEqual(
    readEdges(find(container, ".comment-form")),
  );
});
