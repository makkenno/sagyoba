import { useStudioStateReport } from "../model/file-sync/use-studio-state-report";
import { useStudioFiles } from "../model/flowchart-editor/use-studio-files";
import { useHistoryShortcuts } from "../model/flowchart-editor/use-history-shortcuts";
import { usePanelLayout } from "../model/studio-tools/use-panel-layout";
import { toSideFilesState, useStudioPane } from "../model/studio-tools/use-studio-pane";
import { FilesPanel } from "./files-panel";
import { DiagramCanvas } from "./diagram-canvas";
import { MenuHeader } from "./menu-header";
import { StudioNotices } from "./studio-notices";
import { StudioShell } from "./studio-shell";
import { useNotifications } from "./use-notifications";

export function StudioPage() {
  const filesState = useStudioFiles();
  const panels = usePanelLayout();
  const { fileSync, selectedStudioFile, side } = filesState;
  const mainPane = useStudioPane(filesState);
  const sidePane = useStudioPane(toSideFilesState(filesState));
  const activePane = side.isActive ? sidePane : mainPane;
  const selectFile = (id: string) => {
    mainPane.history.clearSelection();
    void filesState.selectFile(id);
  };
  const openFile = (id: string) => {
    selectFile(id);
    panels.closeOverlay();
  };
  const notifications = useNotifications({ main: mainPane, side: sidePane }, selectFile);
  const { schedules } = notifications;
  const openThread = (place: Parameters<typeof notifications.open>[0]) => {
    notifications.open(place);
    panels.closeOverlay();
  };
  useActivePaneReport(fileSync, activePane);
  useHistoryShortcuts({
    onRedo: activePane.history.redoAndClearSelection,
    onUndo: activePane.history.undoAndClearSelection,
  });

  return (
    <StudioShell
      ai={fileSync.ai}
      panels={panels}
      diagramsPanel={
        <FilesPanel
          fileSync={fileSync}
          header={
            <MenuHeader
              ai={fileSync.ai}
              notifications={{
                held: notifications.held,
                messages: notifications.messages,
                onOpen: openThread,
                onOpenRuns: schedules.open,
                onReadAll: notifications.readAll,
                runs: schedules.unseen,
              }}
              schedules={schedules}
            />
          }
          studioFiles={filesState.studioFiles}
          selectedStudioFileId={selectedStudioFile?.id}
          side={side}
          onCreateFile={(input, folder) => {
            void filesState.createFlowchartDiagram(input, folder);
            panels.closeOverlay();
          }}
          onDuplicateFile={(id) => {
            void filesState.duplicateFile(id);
            panels.closeOverlay();
          }}
          onImportFile={filesState.importMermaidDiagram}
          onDeleteFile={(id) => void filesState.deleteFile(id)}
          onOpenThread={openThread}
          onRenameFile={(id, title) => void filesState.renameDiagram(id, title)}
          onSelectFile={openFile}
        />
      }
      canvas={<DiagramCanvas main={mainPane} side={sidePane} />}
      notice={
        <StudioNotices
          main={mainPane}
          schedules={schedules}
          side={sidePane}
          onSelectFile={openFile}
        />
      }
    />
  );
}

/** 左右のうち、最後に触ったほうの様子を AI に知らせる。 */
function useActivePaneReport(
  { commentLogs, isConnected }: ReturnType<typeof useStudioFiles>["fileSync"],
  { filesState: { fileSync, selectedStudioFile }, selected }: ReturnType<typeof useStudioPane>,
): void {
  useStudioStateReport({
    commentLogs,
    diagram: selectedStudioFile,
    file: fileSync.fileName,
    path: fileSync.filePath,
    isConnected,
    selected,
  });
}
