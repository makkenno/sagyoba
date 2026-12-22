import type { Clock } from "../../../shared/clock.ts";
import type { Language } from "../../../shared/language.ts";
import { toWrittenAt } from "../../../shared/values.ts";
import { toTutorials } from "../domain/tutorial.ts";
import type { FirstRun } from "./ports.ts";

/** はじめて使うフォルダにだけ、AI のコメントが付いた図とノートを置く。消した後に、また出てくることはない。 */
export const addTutorials = async (
  firstRun: FirstRun,
  clock: Clock,
  language: Language,
): Promise<void> => {
  if (!(await firstRun.isNewFolder())) {
    return;
  }
  await firstRun.addTutorials(toTutorials(toWrittenAt(clock.now()), language));
};
