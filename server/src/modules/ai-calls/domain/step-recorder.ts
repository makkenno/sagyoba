import type { AiActivity, AiStep, AiSteps } from "#shared/ai-activity.ts";
import type { WrittenAt } from "#shared/values.ts";

/** 長く動いた AI でも、画面で開ける数にする。超えたら古いものから除く。 */
const maxSteps = 1000;

/** 同じことの知らせが続いたか。Codex は、始まりと終わりの2回知らせ、探す言葉は終わりにだけ入れる。 */
const isRepeated = (last: AiActivity | undefined, next: AiActivity): boolean =>
  last?.action === next.action && (last.detail === undefined || last.detail === next.detail);

export interface StepRecorder {
  readonly add: (activity: AiActivity, at: WrittenAt) => void;
  readonly list: () => AiSteps;
}

/** AI がしたことを、順に覚える。 */
export const createStepRecorder = (): StepRecorder => {
  const steps: AiStep[] = [];
  return {
    add: (activity, at) => {
      const last = steps.at(-1);
      if (last !== undefined && isRepeated(last.activity, activity)) {
        steps[steps.length - 1] = { activity, at: last.at };
        return;
      }
      steps.push({ activity, at });
      if (steps.length > maxSteps) {
        steps.shift();
      }
    },
    list: () => [...steps],
  };
};
