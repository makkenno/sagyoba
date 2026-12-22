import type { Language } from "../../../shared/language.ts";
import { connectAgents, isConnected } from "./connect-agents.ts";
import type { ProjectFolder } from "../domain/connect-line.ts";
import { QuestionSchema } from "./ports.ts";
import type { AgentDocumentName, AgentDocuments, Answer, FirstRun, Question } from "./ports.ts";

const questions: Readonly<Record<Language, Question>> = {
  en: QuestionSchema.parse(
    'Add one line about Sagyoba to AGENTS.md and CLAUDE.md in this project?\nThen next time, you can just tell Claude Code or Codex "check my Sagyoba comments". (y/N) ',
  ),
  ja: QuestionSchema.parse(
    "このプロジェクトの AGENTS.md と CLAUDE.md に、Sagyoba の説明を1行足しますか？\n足しておくと、次から Claude Code や Codex に「Sagyoba のコメントを見て」と言うだけで通じます。 (y/N) ",
  ),
};

interface AskOptions {
  readonly ask: (question: Question) => Promise<Answer>;
  readonly documents: AgentDocuments;
  readonly firstRun: FirstRun;
  readonly folder: ProjectFolder;
  readonly language: Language;
}

/**
 * はじめてのフォルダで、AI の設定（AGENTS.md と CLAUDE.md の1行）を足してよいか、1回だけ聞く。
 * 人のファイルなので、はいと答えたときだけ書く。書いたファイルの名前を返す。
 */
export const askToConnect = async ({
  ask,
  documents,
  firstRun,
  folder,
  language,
}: AskOptions): Promise<readonly AgentDocumentName[]> => {
  if ((await firstRun.wasAsked()) || (await isConnected(documents))) {
    return [];
  }
  const answer = await ask(questions[language]);
  await firstRun.rememberAsked();
  return /^(?:y|yes|はい)$/iu.test(answer) ? await connectAgents(documents, folder) : [];
};
