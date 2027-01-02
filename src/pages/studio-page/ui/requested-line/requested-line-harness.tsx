import { MantineProvider } from "@mantine/core";
import type { ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { afterEach } from "vite-plus/test";
import { page } from "vite-plus/test/browser/context";
import { createAnswerStore } from "../../model/file-sync/answer-store";
import type { RequestedLine } from "../../model/studio-tools/use-line-request";
import { RequestedLineContext } from "./requested-line-context";
import "@mantine/core/styles.css";
import "../studio-page.css";

let cleanup = () => {};
afterEach(() => {
  cleanup();
});

export const answers = { fileName: undefined, store: createAnswerStore(() => false) };
export const common = { createdAt: "", id: "a", title: "記録", updatedAt: "" };
export const countTo = (count: number) => Array.from({ length: count }, (_, index) => index + 1);

/** ファイルを開くのと同時に、words のある行を見せる。 */
export async function renderRequested(
  text: string,
  words: string,
  toView: (text: string) => ReactNode,
) {
  await page.viewport(1200, 800);
  const container = document.createElement("div");
  container.style.cssText = "display:grid;height:700px;width:1000px";
  document.body.append(container);
  const root = createRoot(container);
  let requested: RequestedLine;
  const receive = (next: string) => {
    root.render(
      <MantineProvider>
        <RequestedLineContext value={requested}>{toView(next)}</RequestedLineContext>
      </MantineProvider>,
    );
  };
  const show = (wanted: string) => {
    const lineNumber = text.split("\n").findIndex((line) => line.includes(wanted)) + 1;
    requested = { diagramId: "a", lineNumber, words: [wanted] };
    receive(text);
  };
  show(words);
  cleanup = () => {
    root.unmount();
    container.remove();
  };
  return { container, receive, show };
}

/** 色を付けているあいだの要素。HTML の枠の中も見る。 */
export function findColored(container: HTMLElement): readonly Element[] {
  return [document, container.querySelector("iframe")?.contentDocument].flatMap((shown) =>
    listColored(shown),
  );
}

function listColored(shown: Document | null | undefined): readonly Element[] {
  const view = shown?.defaultView;
  if (!view) return [];
  return view.document.getAnimations().flatMap(({ effect, id, playState }) => {
    // 枠の中のものは別の画面のものなので、その画面の KeyframeEffect で見分ける。
    const target = effect instanceof view.KeyframeEffect ? effect.target : undefined;
    return id === "requested-line" && playState === "running" && target ? [target] : [];
  });
}

/** 色の付いた要素が words を含み、見出しに隠れずに画面に入っているか。 */
export function isShown(container: HTMLElement, words: string): boolean {
  const colored = findColored(container).find(({ textContent }) => textContent.includes(words));
  if (colored === undefined) return false;
  const { bottom, top } = colored.getBoundingClientRect();
  const frame = container.querySelector("iframe");
  if (frame !== null) return top >= 0 && bottom <= frame.clientHeight;
  const area = (
    container.querySelector(".table-scroll, .diff-document-files") ?? container
  ).getBoundingClientRect();
  return top >= area.top && bottom <= area.bottom;
}

export async function waitForPaint(): Promise<void> {
  await new Promise((resolve) => {
    requestAnimationFrame(() => {
      requestAnimationFrame(resolve);
    });
  });
}
