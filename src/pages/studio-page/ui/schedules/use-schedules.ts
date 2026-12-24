import { useState } from "react";
import type { ScheduleBoard } from "#shared/schedules.ts";
import { t } from "../../../../shared/lib/i18n";
import { alertReply } from "../../model/comments/reply-alerts";
import { toEndedRuns, toResultText, useSeenRuns } from "../../model/schedules/ended-runs";
import type { RunArrivals } from "../../model/schedules/run-arrivals";
import { useNewlyEndedRuns } from "../../model/schedules/use-newly-ended-runs";

/** 予定の画面を開くことと、終わった予定の知らせ。board は、つながるまで undefined。 */
export function useSchedules(board: ScheduleBoard | undefined, runArrivals: RunArrivals) {
  const [isOpen, setIsOpen] = useState(false);
  const seen = useSeenRuns();
  const runs = board?.runs ?? [];
  const open = () => {
    setIsOpen(true);
  };

  useNewlyEndedRuns(runArrivals, ([run]) => {
    // 結果が目の前に出ているときは、知らせない。
    if (run === undefined || (isOpen && document.visibilityState === "visible")) return;
    const { id, outcome, title } = run;
    alertReply({
      body: toResultText(outcome)?.slice(0, 200) ?? "",
      onOpen: open,
      tag: id,
      title:
        outcome.kind === "finished"
          ? t("「{0}」の実行が終わりました", title)
          : t("「{0}」を最後まで実行できませんでした", title),
    });
  });

  return {
    close: () => {
      setIsOpen(false);
    },
    isOpen,
    isRunning: runs.some(({ outcome }) => outcome.kind === "running"),
    open,
    /** 結果をまだ見ていないもの。 */
    unseen: toEndedRuns(runs).filter(({ id }) => !seen.has(id)),
  };
}
