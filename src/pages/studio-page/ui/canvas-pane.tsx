import { ActionIcon } from "@mantine/core";
import { X } from "lucide-react";
import type { ReactNode, SyntheticEvent } from "react";
import { t } from "../../../shared/lib/i18n";
import { ActivePaneContext } from "../model/active-pane-context";
import { EditableTitle } from "./common/editable-title";

type CanvasPaneProps = {
  readonly children: ReactNode;
  /** 左右に並べているうちの、最後に触ったほうか。 */
  readonly isActive: boolean;
  readonly name: "main" | "side";
  readonly onActivate: () => void;
  /** 並べるのをやめる。左のものは閉じられないので undefined。 */
  readonly onClose?: () => void;
  /** 名前を変える。ここで変えられないものなら undefined。 */
  readonly onRename: ((title: string) => void) | undefined;
  /** 並べているときだけ出す、見分けるための名前。 */
  readonly title: string | undefined;
};

/** 左右に並べる画面の1つ分。 */
export function CanvasPane({
  children,
  isActive,
  name,
  onActivate,
  onClose,
  onRename,
  title,
}: CanvasPaneProps) {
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
        if (title !== undefined) leaveOtherPane(event);
        onActivate();
      }}
    >
      {title !== undefined && (
        <div className="canvas-pane-header">
          <strong>
            {onRename === undefined ? title : <EditableTitle title={title} onRename={onRename} />}
          </strong>
          {onClose !== undefined && (
            <ActionIcon
              aria-label={t("右の「{0}」を閉じる", title)}
              color="gray"
              size="sm"
              variant="subtle"
              onClick={onClose}
            >
              <X size={16} />
            </ActionIcon>
          )}
        </div>
      )}
      <ActivePaneContext value={isActive}>
        <div className="canvas-pane-body">{children}</div>
      </ActivePaneContext>
    </div>
  );
}

/** キャンバスを押しても、外の入力欄からフォーカスが移らないことがある。残ると、キーがそちらに届く。 */
function leaveOtherPane({ currentTarget }: SyntheticEvent<HTMLElement>): void {
  const focused = document.activeElement;
  if (focused instanceof HTMLElement && !currentTarget.contains(focused)) focused.blur();
}
