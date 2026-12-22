import type { Instant, Milliseconds } from "./values.ts";

/** 時刻と待ち時間。テストでは、進め方を決められるものに差し替える。 */
export interface Clock {
  /** 決まった間隔で動かす。返した関数で止める。 */
  readonly repeat: (interval: Milliseconds, task: () => void) => () => void;
  readonly now: () => Instant;
  readonly sleep: (duration: Milliseconds) => Promise<void>;
}
