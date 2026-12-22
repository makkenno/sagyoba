import { t } from "../../../shared/lib/i18n";
import { Tooltip, UnstyledButton } from "@mantine/core";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { AiPresence } from "#shared/sync-protocol.ts";
import { toAiLabel, toAiState } from "./ai-presence-label";

type PanelHandleProps = {
  readonly isOpen: boolean;
  readonly onToggle: () => void;
  /** メニューを閉じているあいだも、AI の様子が分かるように印を出す。 */
  readonly presence: readonly AiPresence[] | undefined;
};

/** メニューとキャンバスの境目に置く取っ手。開くのも閉じるのも同じ所でできる。 */
export function PanelHandle({ isOpen, onToggle, presence }: PanelHandleProps) {
  const label = isOpen ? t("メニューを隠す") : t("メニューを表示");
  const Icon = isOpen ? ChevronLeft : ChevronRight;
  const ai = isOpen ? undefined : presence;

  return (
    <Tooltip
      label={ai === undefined ? label : t("{0}（{1}）", label, toAiLabel(ai))}
      position="right"
    >
      <UnstyledButton
        aria-description={ai && toAiLabel(ai)}
        aria-expanded={isOpen}
        aria-label={label}
        className="panel-handle"
        onClick={onToggle}
      >
        {ai !== undefined && (
          <span aria-hidden="true" className="panel-handle-ai" data-state={toAiState(ai)}>
            <span className="ai-status-dot" />
          </span>
        )}
        <Icon aria-hidden="true" size={16} />
      </UnstyledButton>
    </Tooltip>
  );
}
