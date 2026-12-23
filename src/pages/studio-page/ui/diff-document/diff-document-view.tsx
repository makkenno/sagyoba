import { Button } from "@mantine/core";
import { useState } from "react";
import { readDiffFiles, readDiffSource, type DiffDocument } from "../../../../entities/flowchart";
import { t } from "../../../../shared/lib/i18n";
import { DiffFileView } from "./diff-file-view";
import { DiffSourceLine } from "./diff-source-line";
import "./diff-document.css";

/** 差分を、ファイルごとに折りたためる形で出す。見るだけで、書き換えない。 */
export function DiffDocumentView({ document }: { readonly document: DiffDocument }) {
  const files = readDiffFiles(document.text);
  /** 折りたたんだファイルの名前。AI が差分を作り直しても、同じ名前なら閉じたままにする。 */
  const [closedPaths, setClosedPaths] = useState<ReadonlySet<string>>(new Set());
  const isAllClosed = files.every(({ path }) => closedPaths.has(path));

  const toggle = (path: string) => {
    setClosedPaths((paths) => {
      const next = new Set(paths);
      if (!next.delete(path)) next.add(path);
      return next;
    });
  };

  return (
    <section aria-label={document.title} className="app-panel diff-document">
      <div className="diff-document-bar">
        <DiffSourceLine source={readDiffSource(document.text)} />
        <span>{t("{0}ファイルの変更", files.length)}</span>
        {files.length > 0 && (
          <Button
            size="compact-xs"
            variant="default"
            onClick={() => {
              setClosedPaths(new Set(isAllClosed ? [] : files.map(({ path }) => path)));
            }}
          >
            {isAllClosed ? t("すべて開く") : t("すべて折りたたむ")}
          </Button>
        )}
      </div>
      <div className="diff-document-files">
        {files.length === 0 && <p>{t("差分として読める所がありません。")}</p>}
        {files.map((file, index) => (
          <DiffFileView
            // 同じファイルが2度出てくる差分もあるので、順番も足す。
            // oxlint-disable-next-line react/no-array-index-key
            key={`${file.path}:${index}`}
            file={file}
            isOpen={!closedPaths.has(file.path)}
            onToggle={() => {
              toggle(file.path);
            }}
          />
        ))}
      </div>
    </section>
  );
}
