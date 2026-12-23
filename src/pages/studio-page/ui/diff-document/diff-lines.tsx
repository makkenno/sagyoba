import { useEffect, useRef, useState } from "react";
import type { DiffHunk, DiffLine } from "../../../../entities/flowchart";
import { t } from "../../../../shared/lib/i18n";

/** 一度に描く行の数。 */
const chunkSize = 100;
/** 1行の高さ。diff-document.css の line-height と合わせる。折り返した行は、これより高くなる。 */
const lineHeight = 20;
/** 1行に出す文字の数。圧縮したコードのような長い行で、画面が止まらないようにする。 */
const maxLineLength = 2000;

const marks = { added: "+", context: " ", note: "\\", removed: "-" } as const;

type DiffRow = DiffLine | { readonly kind: "heading"; readonly text: string };

/** 行を少しずつに分け、見える所に近づいた分だけを描く。 */
export function DiffLines({ hunks }: { readonly hunks: readonly DiffHunk[] }) {
  const rows = hunks.flatMap(({ heading, lines }): readonly DiffRow[] => [
    { kind: "heading", text: heading },
    ...lines,
  ]);
  const starts = Array.from(
    { length: Math.ceil(rows.length / chunkSize) },
    (_, index) => index * chunkSize,
  );
  return starts.map((start) => (
    <DiffChunk key={start} rows={rows.slice(start, start + chunkSize)} />
  ));
}

function DiffChunk({ rows }: { readonly rows: readonly DiffRow[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const [isNear, setIsNear] = useState(false);

  useEffect(() => {
    const chunk = ref.current;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some(({ isIntersecting }) => isIntersecting)) setIsNear(true);
      },
      { root: chunk?.closest(".diff-document-files"), rootMargin: "1000px 0px" },
    );
    if (chunk !== null && !isNear) observer.observe(chunk);
    return () => {
      observer.disconnect();
    };
  }, [isNear]);

  const height = rows.length * lineHeight;
  return (
    <div
      ref={ref}
      className="diff-chunk"
      style={isNear ? { containIntrinsicBlockSize: `auto ${height}px` } : { height }}
    >
      {isNear &&
        rows.map((row, index) => (
          // 行は並べ替えも編集もしない。
          // oxlint-disable-next-line react/no-array-index-key
          <DiffRowView key={index} row={row} />
        ))}
    </div>
  );
}

function DiffRowView({ row }: { readonly row: DiffRow }) {
  if (row.kind === "heading") return <div className="diff-row-heading">{row.text}</div>;
  const { after, before, kind, text } = row;
  const restLength = text.length - maxLineLength;
  return (
    <div className="diff-row" data-kind={kind}>
      <span className="diff-row-number">{before}</span>
      <span className="diff-row-number">{after}</span>
      <span className="diff-row-mark">{marks[kind]}</span>
      <span className="diff-row-text">
        {restLength > 0 ? text.slice(0, maxLineLength) : text}
        {restLength > 0 && (
          <em>{t("この行は長いため、残りの{0}文字を省いています。", restLength)}</em>
        )}
      </span>
    </div>
  );
}
