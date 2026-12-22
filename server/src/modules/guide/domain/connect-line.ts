import { z } from "zod";
import { DocumentTextSchema } from "../../../shared/values.ts";
import type { DocumentText } from "../../../shared/values.ts";

/**
 * プロジェクトから見た、図のフォルダの場所。同じ場所なら空になる。
 * AI が毎回読むファイルに書くので、行や囲みを終わらせて、続きを指示に見せられる文字は受け付けない。
 */
export const ProjectFolderSchema = z
  .string()
  .regex(/^[^\p{Cc}\p{Zl}\p{Zp}`]*$/u)
  .brand<"ProjectFolder">();
export type ProjectFolder = z.infer<typeof ProjectFolderSchema>;

const guidePath = ".sagyoba/README.md";

export const hasConnectLine = (text: DocumentText | undefined): boolean =>
  text?.includes(guidePath) === true;

/** AI に、図のフォルダの説明を読んでもらうための1行。 */
export const toConnectLine = (folder: ProjectFolder): DocumentText => {
  const place = folder === "" ? "." : folder;
  return DocumentTextSchema.parse(
    `- \`${place}/\` holds diagrams and notes that the user views in Sagyoba. When they mention a diagram, a note, or a comment there, read \`${place}/${guidePath}\` first, if it exists.\n`,
  );
};
