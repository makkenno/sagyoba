import { readRowCells, toMissingCells } from "./table-row";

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
