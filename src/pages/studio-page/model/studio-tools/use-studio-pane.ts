import { toSelectedElementActions } from "../flowchart-editor/selected-element-actions";
import type { useStudioFiles } from "../flowchart-editor/use-studio-files";
import { closedCommentView } from "../comments/comment-view";
import { toEditedElementId, toSelectedBranchId } from "./edited-element";
import type { RequestedLine } from "./use-line-request";
import { usePaneSelection } from "./use-pane-selection";

export type StudioFilesState = ReturnType<typeof useStudioFiles>;
export type StudioPane = ReturnType<typeof useStudioPane>;

/** 左右の画面の1つ。開いている図と、その編集・履歴・選んでいるものをまとめて持つ。 */
export function useStudioPane(filesState: StudioFilesState) {
  const {
    addConnectedNode,
    addNode,
    connectElements,
    redo,
    removeEdge,
    removeElements,
    removeNode,
    undo,
  } = filesState;
  const selected = usePaneSelection(filesState.selectedStudioFile?.id);
  const editedId = toEditedElementId(filesState.selectedStudioFile, selected);
  // 選択を外したら編集を閉じ、次に選んだときは、またボタンから始める。
  if (selected.commentView.kind === "edit" && editedId === undefined)
    selected.changeCommentView(closedCommentView);

  return {
    /** 図の上で編集できる、選んでいる要素。 */
    editedId,
    selectedBranchId: toSelectedBranchId(filesState.selectedStudioFile, selected),
    filesState,
    history: {
      clearSelection: selected.clear,
      redoAndClearSelection: () => {
        selected.clear();
        void redo();
      },
      undoAndClearSelection: () => {
        selected.clear();
        void undo();
      },
    },
    selected,
    selection: toSelectedElementActions({
      addConnectedNode,
      addNode,
      connectElements,
      onSelectElement: selected.setSelectedElement,
      removeEdge,
      removeElements,
      removeNode,
      selectedElement: selected.selectedElement,
    }),
  };
}

/** 右に並べて開いているものを、左と同じ形にする。左と同じ部品で編集できるようになる。 */
export function toSideFilesState(filesState: StudioFilesState): StudioFilesState {
  const { fileSync, openFileInSide, side } = filesState;
  const { editors, mermaidCode } = side;
  return {
    ...filesState,
    ...editors,
    fileSync: {
      ...fileSync,
      ...fileSync.sideFile,
      // 切れたことは、左の知らせで1回だけ伝える。
      connectionProblem: undefined,
    },
    mermaidCode,
    openFile: openFileInSide,
    selectedStudioFile: side.document,
  };
}

/** ファイルの行を見せる。もう右で開いていれば、そこで見せる。なければ、左で開いたときに見せる。 */
export function openLine(
  { main, side }: { readonly main: StudioPane; readonly side: StudioPane },
  line: RequestedLine,
  onSelectFile: (id: string) => void,
): void {
  const { diagramId } = line;
  const isInSide = diagramId === side.filesState.selectedStudioFile?.id;
  (isInSide ? side : main).selected.line.request(line);
  if (!isInSide && diagramId !== main.filesState.selectedStudioFile?.id) onSelectFile(diagramId);
}
