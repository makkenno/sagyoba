import path from "node:path";
import { systemClock } from "../adapters/system-clock.ts";
import { say, systemLanguage } from "../adapters/system-language.ts";
import type { Language } from "../shared/language.ts";
import { openInternalFolder } from "../adapters/internal-folder.ts";
import { createAgentDocuments } from "../modules/guide/infrastructure/agent-documents.ts";
import { createFirstRun } from "../modules/guide/infrastructure/first-run.ts";
import * as guide from "../modules/guide/public.ts";

/** プロジェクトから見た、図のフォルダの場所。AI が読むファイルに書けない文字があれば undefined。 */
const toFolder = (project: string, directory: string) =>
  guide.ProjectFolderSchema.safeParse(path.relative(project, directory).replaceAll(path.sep, "/"))
    .data;

export const addTutorials = async (directory: string, language: Language): Promise<void> => {
  await openInternalFolder(directory);
  await guide.addTutorials(createFirstRun(directory), systemClock, language);
};

export const askToConnect = async (
  project: string,
  directory: string,
  ask: (question: string) => Promise<string>,
): Promise<readonly string[]> => {
  const folder = toFolder(project, directory);
  // 書けない場所なら、聞かない。フォルダを開くのは止めない。
  return folder === undefined
    ? []
    : await guide.askToConnect({
        ask: async (question) => guide.AnswerSchema.parse(await ask(question)),
        documents: createAgentDocuments(project),
        firstRun: createFirstRun(directory),
        folder,
        language: systemLanguage,
      });
};

export const connectAgents = async (
  project: string,
  directory: string,
): Promise<readonly string[]> => {
  const folder = toFolder(project, directory);
  if (folder === undefined) {
    throw new Error(
      say({
        en: "Sagyoba cannot add this folder to AGENTS.md and CLAUDE.md, because its path has a line break, a control character, or a backtick.",
        ja: "フォルダの場所に改行、制御文字、バッククォートのどれかがあるので、AGENTS.md と CLAUDE.md に書けません。",
      }),
    );
  }
  return await guide.connectAgents(createAgentDocuments(project), folder);
};

export const isConnected = async (project: string): Promise<boolean> =>
  await guide.isConnected(createAgentDocuments(project));
