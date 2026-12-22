import { t } from "../../../../shared/lib/i18n";
import { ActionIcon, Tooltip } from "@mantine/core";
import { RotateCcw, RotateCw } from "lucide-react";
import { use } from "react";
import { HistoryControlsContext } from "./history-controls-context";

const noHistory = undefined;

/** キャンバスの操作バーに置く、元に戻す・やり直す。 */
export function HistoryButtons({ size = "xl" }: { readonly size?: "md" | "xl" }) {
  const iconSize = size === "xl" ? 20 : 16;
  const history = use(HistoryControlsContext);
  return history === undefined ? (
    noHistory
  ) : (
    <>
      <Tooltip label={t("元に戻す（⌘/Ctrl+Z）")}>
        <ActionIcon
          aria-label={t("元に戻す")}
          disabled={!history.canUndo}
          size={size}
          variant="default"
          onClick={history.onUndo}
        >
          <RotateCcw size={iconSize} />
        </ActionIcon>
      </Tooltip>
      <Tooltip label={t("やり直す（⌘/Ctrl+Shift+Z）")}>
        <ActionIcon
          aria-label={t("やり直す")}
          disabled={!history.canRedo}
          size={size}
          variant="default"
          onClick={history.onRedo}
        >
          <RotateCw size={iconSize} />
        </ActionIcon>
      </Tooltip>
    </>
  );
}
