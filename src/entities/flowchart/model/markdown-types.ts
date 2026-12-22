/** Markdown のノート。図と同じように、ファイルと同期し、一覧に並べる。 */
export type MarkdownDocument = {
  readonly createdAt: string;
  readonly id: string;
  /** ファイルに書く文そのもの。 */
  readonly text: string;
  /** 最初の見出し。なければファイルの名前。 */
  readonly title: string;
  readonly type: "markdown";
  readonly updatedAt: string;
};

/** AI が作った HTML。ファイルの中身を、そのまま画面に出す。 */
export type HtmlDocument = Omit<MarkdownDocument, "type"> & { readonly type: "html" };

/** 箱や線ではなく、文でできているもの。 */
export type WrittenDocument = HtmlDocument | MarkdownDocument;

export function isWrittenDocument<TDiagram extends { readonly type: string }>(
  diagram: TDiagram,
): diagram is Extract<TDiagram, WrittenDocument> {
  return diagram.type === "html" || diagram.type === "markdown";
}
