import { aiLabels } from "#shared/ai-settings.ts";
import type { AiKind } from "#shared/ai-settings.ts";
import { RunFailureSchema } from "#shared/schedules.ts";
import type { RunFailure } from "#shared/schedules.ts";
import type { FolderPath } from "#shared/values.ts";
import type { Language } from "../../../shared/language.ts";

const toText = (language: Language, texts: Readonly<Record<Language, unknown>>): RunFailure =>
  RunFailureSchema.parse(texts[language]);

export const toTimedOut = (language: Language): RunFailure =>
  toText(language, {
    en: "It did not finish in 60 minutes, so it was stopped.",
    ja: "60分たっても終わらなかったため、中止しました。",
  });

export const toMissingAi = (language: Language, kind: AiKind): RunFailure =>
  toText(language, {
    en: `${aiLabels[kind]} was not found on this computer.`,
    ja: `この PC に ${aiLabels[kind]} が見つかりませんでした。`,
  });

export const toNotAllowed = (language: Language, folder: FolderPath): RunFailure =>
  toText(language, {
    en: `AI is not allowed to run in this folder: ${folder}`,
    ja: `このフォルダでは AI の実行が許可されていません: ${folder}`,
  });
