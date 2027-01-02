import { fillCell, readCellText, readRowCells, toCellSource, toMissingCells } from "./table-row";

/** 列の寄せ方。 */
export type ColumnAlign = "center" | "left" | "right";

/** 行の中の、書き換える所。 */
type LineEdit = { readonly from: number; readonly insert: string; readonly to: number };

/** 空のセルだけの行。 */
export function toEmptyRow(columnCount: number): string {
  return `|${"  |".repeat(columnCount)}`;
}

export function isEmptyRow(row: string): boolean {
  return readRowCells(row).every(({ from, to }) => from === to);
}

/** index 番目の列の前に、content のセルを足す。短くて、そこまでセルのない行は変えない。 */
export function insertCell(row: string, index: number, content: string): LineEdit | undefined {
  const cells = readRowCells(row);
  const next = cells[index];
  const filled = content === "" ? "  " : ` ${content} `;
  if (next !== undefined) {
    const hasOpening = row.slice(0, next.start).endsWith("|");
    return { from: next.start, insert: `${hasOpening ? "" : "|"}${filled}|`, to: next.start };
  }
  if (index > cells.length) return undefined;
  const insert = toMissingCells(row, index + 1);
  const end = row.length;
  return { from: end, insert: `${insert.slice(0, insert.lastIndexOf("  |"))}${filled}|`, to: end };
}

/** index 番目のセルを消す。 */
export function removeCell(row: string, index: number): LineEdit | undefined {
  const cells = readRowCells(row);
  const cell = cells[index];
  if (cell === undefined) return undefined;
  const isClosed = row[cell.end] === "|";
  const from = isClosed ? cell.start : Math.max(0, cell.start - 1);
  const to = isClosed ? cell.end + 1 : cell.end;
  const rest = row.slice(0, from) + row.slice(to);
  // 区切りの | が1つもないと、表の行ではなくなる。
  if (cells.length > 1 && !rest.includes("|")) {
    return { from: 0, insert: `| ${rest.trim()} |`, to: row.length };
  }
  return { from, insert: "", to };
}

/** index 番目のセルを写して、すぐ右に足す。 */
export function duplicateCell(row: string, index: number): LineEdit | undefined {
  const cell = readRowCells(row)[index];
  return cell === undefined ? undefined : insertCell(row, index + 1, row.slice(cell.from, cell.to));
}

/** 見出しの下の行の、列の寄せ方を変える。 */
export function alignCell(row: string, index: number, align: ColumnAlign): LineEdit | undefined {
  const cell = readRowCells(row)[index];
  if (cell === undefined) return undefined;
  const width = Math.max(3, cell.to - cell.from);
  const start = align === "right" ? "" : ":";
  const end = align === "left" ? "" : ":";
  const insert = start + "-".repeat(width - start.length - end.length) + end;
  return { from: cell.from, insert, to: cell.to };
}

export function readAlign(row: string, index: number): ColumnAlign | undefined {
  const cell = readRowCells(row)[index];
  const mark = cell === undefined ? "" : row.slice(cell.from, cell.to);
  if (mark.endsWith(":")) return mark.startsWith(":") ? "center" : "right";
  return mark.startsWith(":") ? "left" : undefined;
}

/** from 番目のセルを、to 番目へ動かす。足りないセルは足す。そこまでセルのない短い行は変えない。 */
export function moveCell(row: string, from: number, to: number): LineEdit | undefined {
  const full = row + toMissingCells(row, Math.max(from, to) + 1);
  const cells = readRowCells(full);
  const [first] = cells;
  const isShort = readRowCells(row).length <= Math.min(from, to);
  if (first === undefined || isShort) return undefined;
  // 端に | のない行でも、動かしたセルが区切りとつながらないようにする。
  const sources = cells.map(({ end, start }) => {
    const isOpened = full.slice(0, start).endsWith("|");
    return `${isOpened ? "" : " "}${full.slice(start, end)}${full[end] === "|" ? "" : " "}`;
  });
  const moved = sources.toSpliced(from, 1).toSpliced(to, 0, ...sources.slice(from, from + 1));
  const hasOpening = full.slice(0, first.start).endsWith("|");
  return {
    from: hasOpening ? first.start - 1 : first.start,
    insert: `|${moved.join("|")}|`,
    to: row.length,
  };
}

/** column 番目から右のセルを、values に書き換えた行。足りないセルは足す。 */
export function writeCells(row: string, column: number, values: readonly string[]): string {
  let next = row + toMissingCells(row, column + values.length);
  for (const [offset, value] of values.entries()) {
    const cell = readRowCells(next)[column + offset];
    if (cell !== undefined) {
      const { insert } = fillCell(next, cell, toCellSource(value));
      next = next.slice(0, cell.start) + insert + next.slice(cell.end);
    }
  }
  return next;
}

/** first 番目から last 番目までのセルの、画面に出す文。足りないセルは、空の文にする。 */
export function readCellTexts(row: string, first: number, last: number): readonly string[] {
  const cells = readRowCells(row);
  return Array.from({ length: last - first + 1 }, (_, offset) => {
    const cell = cells[first + offset];
    return cell === undefined ? "" : readCellText(row.slice(cell.from, cell.to));
  });
}

/** first 番目から last 番目までのセルを、空にする。もう空のセルは変えない。 */
export function clearCells(row: string, first: number, last: number): readonly LineEdit[] {
  return readRowCells(row)
    .slice(first, last + 1)
    .flatMap((cell) =>
      cell.from === cell.to
        ? []
        : [{ from: cell.start, insert: fillCell(row, cell, "").insert, to: cell.end }],
    );
}

/** 見出しの下の行を、count 列の分まで伸ばす。 */
export function widenDelimiter(row: string, count: number): string {
  const missing = Math.max(0, count - readRowCells(row).length);
  if (missing === 0) return row;
  return `${row.trimEnd()}${row.trimEnd().endsWith("|") ? "" : " |"}${" --- |".repeat(missing)}`;
}

/** 写したセルから、表の文を作る。1行目を見出しにする。 */
export function toTableSource(cells: readonly (readonly string[])[]): string {
  const width = Math.max(...cells.map((row) => row.length));
  const [header = "", ...body] = cells.map((row) => writeCells(toEmptyRow(width), 0, row));
  return [header, widenDelimiter("| --- |", width), ...body].join("\n");
}
