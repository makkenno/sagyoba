import { FileDiff, MessagesSquare, NotebookText, SquareKanban, Workflow } from "lucide-react";
import type { StudioFileSummary } from "../../../entities/flowchart";
import { t } from "../../../shared/lib/i18n";

/** 一覧の名前の左に出す印。会話、カンバン、ノート、差分、それ以外の図を見分ける。 */
export function DiagramKindIcon({ diagram }: { readonly diagram: StudioFileSummary }) {
  const { Icon, label } = toKind(diagram);
  return <Icon aria-label={label} className="diagram-list-kind" size={14} />;
}

function toKind({ isChat, isKanban, type }: StudioFileSummary) {
  if (isChat === true) return { Icon: MessagesSquare, label: t("会話") };
  if (isKanban === true) return { Icon: SquareKanban, label: t("カンバン") };
  if (type === "markdown") return { Icon: NotebookText, label: t("ノート") };
  if (type === "diff") return { Icon: FileDiff, label: t("差分") };
  return { Icon: Workflow, label: t("図") };
}
