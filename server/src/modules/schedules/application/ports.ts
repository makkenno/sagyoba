import type { Schedule, ScheduleId, ScheduleRun } from "#shared/schedules.ts";
import type { Instant } from "../../../shared/values.ts";

/** 予定と、動かした記録。図のフォルダごとに覚える。 */
export interface ScheduleRepository {
  /**
   * この時刻の分を引き受ける。もう引き受けていたら false。
   * 同じフォルダを開いた Sagyoba がいくつあっても、1回だけ動かすために使う。
   */
  readonly claim: (id: ScheduleId, due: Instant) => Promise<boolean>;
  /** この時刻の分を、もうだれかが引き受けたか。 */
  readonly isClaimed: (id: ScheduleId, due: Instant) => Promise<boolean>;
  /** 新しい順。 */
  readonly readRuns: () => Promise<readonly ScheduleRun[]>;
  readonly readSchedules: () => Promise<readonly Schedule[]>;
  /** 同じ ID の記録があれば書き換え、なければ足す。古いものは捨てる。 */
  readonly saveRun: (run: ScheduleRun) => Promise<void>;
  readonly updateSchedules: (
    update: (schedules: readonly Schedule[]) => readonly Schedule[],
  ) => Promise<void>;
}
