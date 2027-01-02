import { openLink } from "../../model/file-link";
import { announceHtmlPress, announceQuoteChange } from "../quotes/quote-events";

/** 枠の中の操作を、画面のほかの所と同じように使えるようにする。 */
export function listenToPage(
  frame: HTMLIFrameElement,
  page: Document,
  {
    onOpenFile,
    onScroll,
  }: {
    readonly onOpenFile: (name: string) => boolean;
    readonly onScroll: (position: { readonly left: number; readonly top: number }) => void;
  },
) {
  const change = () => {
    announceQuoteChange(frame);
  };
  page.addEventListener("click", (event) => {
    const link = findLink(page, event.target);
    if (link === undefined) {
      announceHtmlPress(frame, event);
      return;
    }
    // 枠の中では別のページを開かない。
    event.preventDefault();
    if (link.startsWith("#")) scrollToId(page, link.slice(1));
    else openLink(link, onOpenFile);
  });
  page.addEventListener("keydown", (event) => {
    forwardKey(frame, event);
  });
  page.addEventListener("pointerup", change);
  page.addEventListener("keyup", change);
  page.addEventListener("selectionchange", () => {
    if (page.getSelection()?.isCollapsed !== false) change();
  });
  page.addEventListener("scroll", () => {
    const { scrollX: left = 0, scrollY: top = 0 } = frame.contentWindow ?? {};
    onScroll({ left, top });
    change();
  });
  change();
}

/** 枠の中の要素は、別の画面の Element なので、その画面のもので見分ける。 */
function findLink(page: Document, target: EventTarget | null): string | undefined {
  const view = page.defaultView;
  if (view === null || !(target instanceof view.Element)) return undefined;
  return target.closest("a[href]")?.getAttribute("href") ?? undefined;
}

function scrollToId(page: Document, hash: string) {
  let id = hash;
  try {
    id = decodeURIComponent(hash);
  } catch {
    // 読めなければ、書いてあるまま探す。
  }
  page.querySelector(`#${id}`)?.scrollIntoView();
}

/** 入力欄に書いている文字を、画面のキーの操作と取り違えない。 */
function isWriting(target: EventTarget | null): boolean {
  const { localName, type } = (target ?? {}) as Partial<HTMLInputElement>;
  if (localName === "input") return type !== "checkbox" && type !== "radio";
  return localName === "select" || localName === "textarea";
}

/** 枠の中にいても、コメントを始めるキーを使えるようにする。 */
function forwardKey(frame: HTMLIFrameElement, event: KeyboardEvent) {
  if (isWriting(event.target)) return;
  const { altKey, code, ctrlKey, key, metaKey, shiftKey } = event;
  const isHandled = !frame.dispatchEvent(
    new KeyboardEvent("keydown", {
      altKey,
      bubbles: true,
      cancelable: true,
      code,
      ctrlKey,
      key,
      metaKey,
      shiftKey,
    }),
  );
  if (isHandled) event.preventDefault();
}
