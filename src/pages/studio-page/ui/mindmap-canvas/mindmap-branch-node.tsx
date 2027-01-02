import { Handle, Position, type NodeProps } from "@xyflow/react";
import { useRef } from "react";
import { t } from "../../../../shared/lib/i18n";
import { isTypingKey } from "../../../../shared/lib/keyboard";
import type { BranchWriting, MindmapNode, WritingFinish } from "./mindmap-types";

/** 枝の箱。ダブルクリックすると、その場で文を書き直せる。 */
export function MindmapBranchNode({ data, id, selected }: NodeProps<MindmapNode>) {
  const { isRoot, label, onRename, size, writing } = data;
  return (
    <div
      className="mindmap-branch"
      data-mindmap-branch-id={id}
      data-root={isRoot}
      data-selected={selected}
      data-writing={writing !== undefined}
      style={size}
      onDoubleClick={writing === undefined ? onRename : undefined}
    >
      {!isRoot && <Handle isConnectable={false} position={Position.Left} type="target" />}
      {writing === undefined ? <span>{label}</span> : <BranchInput writing={writing} />}
      <Handle isConnectable={false} position={Position.Right} type="source" />
    </div>
  );
}

/** 枝の文を書く欄。Enter で書き終え、Tab で続けて子を書く。Shift+Enter は改行。 */
function BranchInput({ writing }: { readonly writing: BranchWriting }) {
  // 書き終えると欄が消え、フォーカスを失った知らせも届く。2回は書き終えない。
  const isFinishedRef = useRef(false);
  const finish = (how: WritingFinish) => {
    if (isFinishedRef.current) return;
    isFinishedRef.current = true;
    writing.onFinish(how);
  };
  return (
    <textarea
      aria-label={t("枝の言葉")}
      className="nodrag nopan nowheel"
      ref={focusAll}
      rows={1}
      value={writing.label}
      onBlur={() => {
        finish("blur");
      }}
      onChange={(event) => {
        writing.onChange(event.currentTarget.value);
      }}
      onKeyDown={(event) => {
        event.stopPropagation();
        if (isTypingKey(event.nativeEvent)) return;
        if (event.key === "Escape") {
          isFinishedRef.current = true;
          writing.onCancel();
        }
        if (event.shiftKey || (event.key !== "Enter" && event.key !== "Tab")) return;
        event.preventDefault();
        finish(event.key === "Tab" ? "child" : "done");
      }}
    />
  );
}

function focusAll(element: HTMLTextAreaElement | null) {
  element?.focus({ preventScroll: true });
  element?.select();
}
