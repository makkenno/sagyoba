import type { StudioPane } from "../model/studio-tools/use-studio-pane";
import { CanvasPane } from "./canvas-pane";
import { CommentedDiagram } from "./commented-diagram";
import { HistoryControlsContext } from "./common/history-controls-context";
import { MermaidCodeContext } from "./common/mermaid-code-context";
import { SplitContext } from "./common/split-context";
import { CreateInSide } from "./create-in-side";
import { DiagramCanvasByType } from "./diagram-canvas-by-type";
import { ElementEditorFields } from "./element-editor-fields";
import { FileChangeStyle } from "./file-change-style";
import { openThread } from "./open-thread";

type DiagramCanvasProps = {
  readonly main: StudioPane;
  readonly side: StudioPane;
};

/** 開いている図やノート。右にもう1つ開いていれば、左右に並べる。 */
export function DiagramCanvas({ main, side }: DiagramCanvasProps) {
  const { close, document, isActive, setIsActive } = main.filesState.side;
  const isSplit = document !== undefined;

  return (
    <SplitContext value={isSplit}>
      <div className="canvas-panes" data-split={isSplit}>
        <CanvasPane
          isActive={!isActive}
          name="main"
          title={isSplit ? (main.filesState.selectedStudioFile?.title ?? "") : undefined}
          onActivate={() => {
            setIsActive(false);
          }}
          onRename={main.renameNote}
          onSwap={() => {
            // 右のものを左で開くと、左右が入れ替わる。
            void main.filesState.selectFile(document?.id);
          }}
        >
          <PaneCanvas name="main" other={side} pane={main} />
        </CanvasPane>
        {isSplit && (
          <CanvasPane
            actions={<CreateInSide filesState={main.filesState} />}
            isActive={isActive}
            name="side"
            title={document.title}
            onActivate={() => {
              setIsActive(true);
            }}
            onClose={close}
            onRename={side.renameNote}
          >
            <PaneCanvas name="side" other={main} pane={side} />
          </CanvasPane>
        )}
        {!isSplit && <CreateInSide filesState={main.filesState} />}
      </div>
    </SplitContext>
  );
}

/** 左右の画面の1つに出す、図やノートの編集画面。 */
function PaneCanvas({
  name,
  other,
  pane,
}: {
  readonly name: "main" | "side";
  /** 左右のもう片方。並べていないときは、何も開いていない。 */
  readonly other: StudioPane;
  readonly pane: StudioPane;
}) {
  const { editedId, filesState, history, selected, selection } = pane;
  const { canRedo, canUndo, fileSync, mermaidCode, selectedStudioFile } = filesState;
  const canvas = (
    <DiagramCanvasByType filesState={filesState} selected={selected} selection={selection} />
  );

  return (
    <HistoryControlsContext
      value={{
        canRedo,
        canUndo,
        onRedo: history.redoAndClearSelection,
        onUndo: history.undoAndClearSelection,
      }}
    >
      <FileChangeStyle {...fileSync.highlight} scope={`[data-pane="${name}"]`} />
      {selectedStudioFile === undefined ? (
        canvas
      ) : (
        <CommentedDiagram
          key={selectedStudioFile.id}
          diagram={selectedStudioFile}
          editor={
            editedId === undefined
              ? undefined
              : {
                  fields: <ElementEditorFields diagram={selectedStudioFile} pane={pane} />,
                  id: editedId,
                }
          }
          fileName={fileSync.fileName}
          fileSync={fileSync}
          onOpenFile={filesState.openFile}
          onOpenThread={(fileName, threadId) => {
            openThread({ other, pane }, fileName, threadId);
          }}
          view={selected.commentView}
          onChangeView={selected.changeCommentView}
          onRename={(title) => void filesState.renameDiagram(selectedStudioFile.id, title)}
        >
          <MermaidCodeContext value={mermaidCode}>{canvas}</MermaidCodeContext>
        </CommentedDiagram>
      )}
    </HistoryControlsContext>
  );
}
