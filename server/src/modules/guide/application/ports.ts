import { z } from "zod";
import type { DocumentText } from "../../../shared/values.ts";
import type { Tutorial } from "../domain/tutorial.ts";

/** AI が起動したときに読む、人のファイル。 */
export type AgentDocumentName = "AGENTS.md" | "CLAUDE.md";

/** 端末で人に聞く文と、その答え。 */
export const QuestionSchema = z.string().brand<"Question">();
export type Question = z.infer<typeof QuestionSchema>;
export const AnswerSchema = z.string().trim().brand<"Answer">();
export type Answer = z.infer<typeof AnswerSchema>;

export interface AgentDocuments {
  readonly append: (name: AgentDocumentName, text: DocumentText) => Promise<void>;
  /** 新しく作る。同じ名前のものがあれば、上書きせずに止める。 */
  readonly create: (name: AgentDocumentName, text: DocumentText) => Promise<void>;
  readonly read: (name: AgentDocumentName) => Promise<DocumentText | undefined>;
}

/** 図のフォルダで、はじめての人への案内が済んだか。 */
export interface FirstRun {
  readonly addTutorials: (tutorials: readonly Tutorial[]) => Promise<void>;
  /** 何も入っていない、はじめて使うフォルダか。 */
  readonly isNewFolder: () => Promise<boolean>;
  readonly rememberAsked: () => Promise<void>;
  readonly wasAsked: () => Promise<boolean>;
}
