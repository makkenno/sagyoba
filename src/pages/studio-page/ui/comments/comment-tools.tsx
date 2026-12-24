import { t } from "../../../../shared/lib/i18n";
import { Button } from "@mantine/core";
import { MessageSquarePlus, MessagesSquare } from "lucide-react";
import type { CommentThread } from "#shared/comment-log.ts";
import { findWorkingAiNames, useNow } from "../../model/comments/working-ais";
import { FileReferencesButton } from "./file-references-button";
import type { CommentControls } from "./use-comment-view";

type CommentToolsProps = {
  readonly controls: CommentControls;
  readonly threads: readonly CommentThread[];
};

/** コメントを付けるボタンと、一覧を開くボタン。 */
export function CommentTools({ controls, threads }: CommentToolsProps) {
  const { close, openList, start, view } = controls;
  const openCount = threads.filter((thread) => !thread.isResolved).length;
  const workingAis = findWorkingAiNames(threads, useNow());
  const listLabel = t("コメントの一覧（未解決 {0}件）", openCount);

  if (view.kind === "picking") {
    return (
      <div className="comment-tools">
        <output className="comment-picking">{t("コメントを付ける場所を選んでください")}</output>
        <Button size="compact-sm" variant="default" onClick={close}>
          {t("やめる")}
        </Button>
      </div>
    );
  }
  return (
    <div className="comment-tools">
      <Button
        aria-keyshortcuts="C"
        aria-label={t("コメント")}
        className="comment-start-button"
        leftSection={<MessageSquarePlus size={14} />}
        size="compact-sm"
        title={t("コメントを付ける（C）")}
        variant="default"
        onClick={start}
      >
        {t("コメント")}
      </Button>
      {threads.length > 0 && (
        <Button
          aria-expanded={view.kind === "list"}
          aria-label={
            workingAis === undefined
              ? listLabel
              : `${listLabel}${t("、")}${t("{0} が対応中です", workingAis.join(t("、")))}`
          }
          className="comment-list-button"
          leftSection={<MessagesSquare size={14} />}
          size="compact-sm"
          variant="default"
          onClick={view.kind === "list" ? close : openList}
        >
          {openCount}
          {workingAis !== undefined && <span className="comment-pin-working" />}
        </Button>
      )}
      <FileReferencesButton />
    </div>
  );
}
