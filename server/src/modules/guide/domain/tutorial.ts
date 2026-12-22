import { CommentLinesSchema, FileTextSchema, SyncedFileNameSchema } from "#shared/values.ts";
import type { CommentLines, FileText, SyncedFileName, WrittenAt } from "#shared/values.ts";
import type { Language } from "../../../shared/language.ts";
import { tutorialTexts } from "./tutorial-texts.ts";

interface TutorialNames {
  /** はじめて使う人に、カードの作業をコメントで頼む体験をしてもらうカンバン。 */
  readonly board: SyncedFileName;
  /** はじめて使う人に、コメントで直す体験をしてもらう図。 */
  readonly diagram: SyncedFileName;
  /** はじめて使う人に、コメントで説明資料を作ってもらう体験をしてもらうノート。 */
  readonly material: SyncedFileName;
}

const toNames = (language: Language): TutorialNames => ({
  board: SyncedFileNameSchema.parse(tutorialTexts[language].boardName),
  diagram: SyncedFileNameSchema.parse(tutorialTexts[language].diagramName),
  material: SyncedFileNameSchema.parse(tutorialTexts[language].materialName),
});

export const tutorialNames: Readonly<Record<Language, TutorialNames>> = {
  en: toNames("en"),
  ja: toNames("ja"),
};

export interface Tutorial {
  /** コメントのファイルの中身。 */
  readonly comments: CommentLines;
  readonly name: SyncedFileName;
  readonly text: FileText;
}

const toCommentLines = (at: WrittenAt, comments: readonly object[]): CommentLines =>
  CommentLinesSchema.parse(
    comments.map((comment) => `${JSON.stringify({ at, by: "ai", ...comment })}\n`).join(""),
  );

/** AI のコメントが付いた図、カンバン、ノート。at は、コメントを書いた時刻。 */
export const toTutorials = (at: WrittenAt, language: Language): readonly Tutorial[] => {
  const texts = tutorialTexts[language];
  const names = tutorialNames[language];
  return [
    {
      comments: toCommentLines(at, texts.diagramComments),
      name: names.diagram,
      text: FileTextSchema.parse(texts.diagram),
    },
    {
      comments: toCommentLines(at, texts.boardComments),
      name: names.board,
      text: FileTextSchema.parse(texts.board),
    },
    {
      comments: toCommentLines(at, texts.materialComments),
      name: names.material,
      text: FileTextSchema.parse(texts.material),
    },
  ];
};
