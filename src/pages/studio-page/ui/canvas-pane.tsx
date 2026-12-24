import type { ReactNode, SyntheticEvent } from "react";
import { ActivePaneContext } from "../model/active-pane-context";
import { PaneToolsContext } from "./common/pane-tools-context";
import { usePaneToolsPlace } from "./common/use-pane-tools-place";
import { PaneHeader, type PaneHeaderProps } from "./pane-header";

type CanvasPaneProps = {
  readonly children: ReactNode;
  /** 上の帯に出すもの。何も開いていなければ undefined。 */
  readonly header: Omit<PaneHeaderProps, "name"> | undefined;
  /** 左右に並べているうちの、最後に触ったほうか。 */
  readonly isActive: boolean;
  readonly isSplit: boolean;
  readonly name: "main" | "side";
  readonly onActivate: () => void;
};

/** 左右に並べる画面の1つ分。 */
export function CanvasPane({
  children,
  header,
  isActive,
  isSplit,
  name,
  onActivate,
}: CanvasPaneProps) {
  const { place, toolsRef } = usePaneToolsPlace();

  return (
    <div
      className="canvas-pane"
      data-active={isActive}
      data-pane={name}
      role="presentation"
      onFocusCapture={onActivate}
      onKeyDownCapture={onActivate}
      onPointerDownCapture={(event) => {
        // 並べているときは、もう片方で書きかけの文字を、そちらの図に決めてから移る。
        if (isSplit) leaveOtherPane(event);
        onActivate();
      }}
    >
      {header !== undefined && <PaneHeader {...header} name={name} toolsRef={toolsRef} />}
      <ActivePaneContext value={isActive}>
        <PaneToolsContext value={place}>
          <div className="canvas-pane-body">{children}</div>
        </PaneToolsContext>
      </ActivePaneContext>
    </div>
  );
}

/** キャンバスを押しても、外の入力欄からフォーカスが移らないことがある。残ると、キーがそちらに届く。 */
function leaveOtherPane({ currentTarget }: SyntheticEvent<HTMLElement>): void {
  const focused = document.activeElement;
  if (focused instanceof HTMLElement && !currentTarget.contains(focused)) focused.blur();
}
