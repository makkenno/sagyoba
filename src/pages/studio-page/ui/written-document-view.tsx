import {
  isKanbanDocument,
  type KanbanEdit,
  type WrittenDocument,
} from "../../../entities/flowchart";
import { DiffDocumentView } from "./diff-document/diff-document-view";
import { HtmlDocumentView } from "./html-document/html-document-view";
import type { HtmlAnswers } from "./html-document/use-html-answers";
import { KanbanBoard } from "./kanban/kanban-board";
import { MarkdownEditor } from "./markdown-editor/markdown-editor";

type WrittenDocumentViewProps = {
  readonly answers: HtmlAnswers;
  readonly document: WrittenDocument;
  readonly onChangeText: (shown: string, next: string) => Promise<void>;
  readonly onEditKanban: (edit: KanbanEdit) => Promise<void>;
  readonly onOpenFile: (name: string) => boolean;
};

/** ノートは書けて、HTML と差分は見るだけ。印のあるノートは、カンバンとして出す。 */
export function WrittenDocumentView({
  answers,
  document,
  onChangeText,
  onEditKanban,
  onOpenFile,
}: WrittenDocumentViewProps) {
  if (document.type === "diff") return <DiffDocumentView document={document} />;
  if (document.type === "html") {
    return <HtmlDocumentView answers={answers} document={document} onOpenFile={onOpenFile} />;
  }
  return isKanbanDocument(document) ? (
    <KanbanBoard document={document} onEdit={onEditKanban} onOpenFile={onOpenFile} />
  ) : (
    <MarkdownEditor document={document} onChangeText={onChangeText} onOpenFile={onOpenFile} />
  );
}
