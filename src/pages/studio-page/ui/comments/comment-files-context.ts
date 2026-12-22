import { createContext } from "react";
import type { LinkedFile } from "../../model/comments/linked-files";

type CommentFiles = {
  readonly files: readonly LinkedFile[];
  /** ファイルを画面の中で開く。開けるファイルがなければ false を返す。 */
  readonly openFile: (name: string) => boolean;
};

/** コメントからリンクできるファイルと、その開き方。 */
export const CommentFilesContext = createContext<CommentFiles>({
  files: [],
  openFile: () => false,
});
