import { toDiffRows } from "#shared/diff-lines.ts";
import { readDiffDocument } from "../../../../entities/flowchart";
import { t } from "../../../../shared/lib/i18n";
import { CommentAuthorIcon } from "../comments/comment-message";
import { DiffRowView } from "./diff-row-view";
import "./diff-document.css";

/** 「新規作成」に出す、コメントの付いた差分の見本。 */
export function DiffSample({ text }: { readonly text: string }) {
  const [file] = readDiffDocument({
    createdAt: "",
    id: "diff-sample",
    text,
    title: "",
    type: "diff",
    updatedAt: "",
  });
  // 見本では、塊の始まりの行（@@）を出さない。
  const rows = toDiffRows(file).filter(({ kind }) => kind !== "heading");
  return (
    <div aria-hidden="true" className="diff-sample">
      <div className="diff-chunk">
        {rows.map((row, index) => (
          <DiffRowView
            key={`${row.kind}:${row.text}`}
            canComment={false}
            id={`sample-${index}`}
            index={index}
            isFirst={false}
            mark={row.kind === "added" ? "commented" : undefined}
            path={file.path}
            pins={undefined}
            row={row}
          />
        ))}
      </div>
      <p>
        <CommentAuthorIcon by="user" />
        {t("在庫が足りないときは、どうなる？")}
      </p>
    </div>
  );
}
