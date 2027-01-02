import { t } from "../../../shared/lib/i18n";
import { decodeCell, encodeCell, toUniqueCell } from "./table-cells";
import { toCheckedText } from "./table-checkbox";
import { pad, toLines, type Lines } from "./table-lines";

export type TableColumn = {
  /** 同じ名前の列があっても見分けられる ID。 */
  readonly id: string;
  readonly name: string;
};

export type TableRow = {
  /** 列と同じ順の値。足りないセルは空にする。 */
  readonly cells: readonly string[];
  /** 行の名前から決まる ID。同じ値の行があっても見分けられる。 */
  readonly id: string;
  /** 画面に出す、行の名前。 */
  readonly name: string;
  /** ファイルでの、見出しを除いた行の番号。1から数える。 */
  readonly number: number;
  /** ファイルに書いてある、行の名前。コメントはこの文で行を指す。 */
  readonly writtenName: string;
};

export type Table = {
  readonly columns: readonly TableColumn[];
  /** 行の名前になる列の番号。0から数える。 */
  readonly nameIndex: number;
  readonly rows: readonly TableRow[];
};

/** ファイルの文と、TSV には書けない、行の名前になる列の名前。なければ1列目。 */
export type TableSource = { readonly nameColumn?: string | undefined; readonly text: string };

/** 表を書き換える。変えられないときは、渡されたものをそのまま返す。 */
export type TableEdit = (source: TableSource) => TableSource;

/** 貼り付けたセルを入れる所。 */
export type PastePlace = {
  readonly columnId: string;
  /** 画面に出ている順の、貼り付ける行。足りない分は、最後に行を足す。 */
  readonly rowIds: readonly string[];
};

/** ある行のすぐ上か、すぐ下。 */
export type RowPlace = { readonly rowId: string; readonly side: "above" | "below" };

/** 1行目を列の名前、2行目からを1件ずつの行として読む。 */
export function readTable({ nameColumn, text }: TableSource): Table {
  const [header = [], ...body] = toLines(text);
  const width = Math.max(header.length, ...body.map((cells) => cells.length));
  const toFull = (cells: readonly string[]) =>
    Array.from({ length: width }, (_, index) => decodeCell(cells[index] ?? ""));
  const names = toFull(header);
  const columnIds = toIds(names);
  // その名前の列がなくなっていれば、1列目に戻す。
  const nameIndex = Math.max(0, nameColumn === undefined ? 0 : names.indexOf(nameColumn));
  const writtenNames = body.map((cells) => cells[nameIndex] ?? "");
  const rowIds = toIds(writtenNames);
  return {
    columns: names.map((name, index) => ({ id: columnIds[index], name })),
    nameIndex,
    rows: body.map((cells, index) => ({
      cells: toFull(cells),
      id: rowIds[index],
      name: decodeCell(writtenNames[index]),
      number: index + 1,
      writtenName: writtenNames[index],
    })),
  };
}

export function setTableCell(rowId: string, columnId: string, value: string): TableEdit {
  return editLines((lines, table) => {
    const column = findIndex(table.columns, columnId);
    const row = findIndex(table.rows, rowId);
    return column === -1 || row === -1
      ? lines
      : writeCell({ lines, nameIndex: table.nameIndex }, row, column, value);
  });
}

/** 選んだ行と列の、重なるセルを空にする。 */
export function clearTableCells(
  rowIds: readonly string[],
  columnIds: readonly string[],
): TableEdit {
  return editLines((lines, { columns, nameIndex, rows }) => {
    let next = lines;
    for (const rowId of rowIds) {
      for (const columnId of columnIds) {
        const [row, column] = [findIndex(rows, rowId), findIndex(columns, columnId)];
        const isFound = row !== -1 && column !== -1;
        if (isFound) next = writeCell({ lines: next, nameIndex }, row, column, "");
      }
    }
    return next;
  });
}

/** チェックボックスのセルに、印を付けるか外す。 */
export function checkTableCell(rowId: string, columnId: string, isChecked: boolean): TableEdit {
  return (source) => {
    const { columns, rows } = readTable(source);
    const values = rows.map(({ cells }) => cells[findIndex(columns, columnId)] ?? "");
    return setTableCell(rowId, columnId, toCheckedText(isChecked, values))(source);
  };
}

/** 空の行を、place に足す。place がないか、その行がもうなければ、最後に足す。 */
export function addTableRow(place?: RowPlace): TableEdit {
  return editLines((lines, { columns, rows }) => {
    if (columns.length === 0) return lines;
    const index = findPlaceIndex(rows, place) ?? rows.length;
    return lines.toSpliced(index + 1, 0, pad([], columns.length));
  });
}

/** 行を写して、すぐ下に足す。行の名前は、ほかの行と重ならないように番号を付ける。 */
export function duplicateTableRow(rowId: string): TableEdit {
  return editLines((lines, { nameIndex, rows }) => {
    const row = findIndex(rows, rowId);
    if (row === -1) return lines;
    const names = rows.map(({ name }) => name);
    const name = encodeCell(toUniqueCell(rows[row].name, names));
    // 名前のない短い行は、書いてあるまま写す。
    const copy = name === "" ? lines[row + 1] : lines[row + 1].with(nameIndex, name);
    return lines.toSpliced(row + 2, 0, copy);
  });
}

/** 行を place へまとめて動かす。離れた行は、ファイルの順のまま1か所に集める。行の書き方は変えない。 */
export function moveTableRows(rowIds: ReadonlySet<string>, place: RowPlace): TableEdit {
  return editLines((lines, { rows }) => {
    const order = toMovedRows(rows, rowIds, place);
    // 動かす前と同じ順なら、書き直さない。
    if (order.every((row, index) => row === rows[index])) return lines;
    return [lines[0], ...order.map(({ number }) => lines[number])];
  });
}

/** rowIds の行を place へ動かした後の、行の順。 */
export function toMovedRows(
  rows: readonly TableRow[],
  rowIds: ReadonlySet<string>,
  place: RowPlace,
): readonly TableRow[] {
  const index = findPlaceIndex(rows, place);
  if (index === undefined) return rows;
  const isMoved = ({ id }: TableRow) => rowIds.has(id);
  return [
    ...rows.slice(0, index).filter((row) => !isMoved(row)),
    ...rows.filter((row) => isMoved(row)),
    ...rows.slice(index).filter((row) => !isMoved(row)),
  ];
}

export function removeTableRows(rowIds: ReadonlySet<string>): TableEdit {
  return editLines((lines, { rows }) => {
    const kept = rows.filter(({ id }) => !rowIds.has(id));
    return kept.length === rows.length
      ? lines
      : [lines[0], ...kept.map(({ number }) => lines[number])];
  });
}

/** 写したセルを、place から右下へ入れる。空の表では、1行目を列の名前にする。 */
export function pasteTableCells(place: PastePlace | undefined, cells: Lines): TableEdit {
  return editLines((lines, table) => {
    if (table.columns.length === 0) {
      const [header = [], ...body] = cells;
      const width = Math.max(...cells.map((row) => row.length));
      const wide = { lines: widen([[]], [], width, header), nameIndex: 0 };
      return writeRows(wide, [], 0, body);
    }
    const column = findIndex(table.columns, place?.columnId);
    if (place === undefined || column === -1) return lines;
    const rows = place.rowIds.map((id) => findIndex(table.rows, id)).filter((row) => row !== -1);
    const width = Math.max(table.columns.length, ...cells.map((row) => column + row.length));
    const wide = { lines: widen(lines, table.columns, width), nameIndex: table.nameIndex };
    return writeRows(wide, rows, column, cells);
  });
}

/** cells を、rows の行へ順に書く。rows が足りなければ、最後に行を足す。 */
function writeRows(
  { lines, nameIndex }: NamedLines,
  rows: readonly number[],
  column: number,
  cells: Lines,
): Lines {
  const addedCount = Math.max(0, cells.length - rows.length);
  const targets = [
    ...rows,
    ...Array.from({ length: addedCount }, (_, index) => lines.length - 1 + index),
  ];
  const added = Array.from({ length: addedCount }, () => pad([], lines[0].length));
  let next: Lines = [...lines, ...added];
  for (const [index, values] of cells.entries()) {
    for (const [offset, value] of values.entries())
      next = writeCell({ lines: next, nameIndex }, targets[index], column + offset, value);
  }
  return next;
}

/** 貼り付けた分だけ、列を右に足す。名前がなければ「列 5」のように付ける。 */
function widen(
  lines: Lines,
  columns: readonly TableColumn[],
  width: number,
  wanted: readonly string[] = [],
): Lines {
  if (width <= columns.length) return lines;
  const names = [...toNames(columns)];
  while (names.length < width) {
    const name = wanted[names.length] ?? "";
    names.push(toUniqueCell(name === "" ? t("列 {0}", names.length + 1) : name, names));
  }
  const added = names.slice(columns.length).map((name) => encodeCell(name));
  const [header = [], ...body] = lines;
  return [[...pad(header, columns.length), ...added], ...body];
}

function writeCell(
  { lines, nameIndex }: NamedLines,
  row: number,
  column: number,
  value: string,
): Lines {
  const cells = lines[row + 1];
  const current = decodeCell(cells[column] ?? "");
  const text =
    column === nameIndex
      ? toUniqueCell(
          value,
          lines.slice(1).map((others) => decodeCell(others[nameIndex] ?? "")),
          current,
        )
      : value;
  // 値が同じなら、AI などが書いた書き方のまま残す。
  if (text === current) return lines;
  return lines.with(row + 1, pad(cells, column + 1).with(column, encodeCell(text)));
}

/** 行ごとのセルと、行の名前になる列の番号。 */
export type NamedLines = { readonly lines: Lines; readonly nameIndex: number };

function editLines(edit: (lines: Lines, table: Table) => Lines): TableEdit {
  return (source) => {
    const lines = toLines(source.text);
    const next = edit(lines, readTable(source));
    return next === lines ? source : { ...source, text: toText(next) };
  };
}

export function toText(lines: Lines): string {
  return lines.map((cells) => `${cells.join("\t")}\n`).join("");
}

function toIds(names: readonly string[]): readonly string[] {
  const counts = new Map<string, number>();
  return names.map((name) => {
    const count = counts.get(name) ?? 0;
    counts.set(name, count + 1);
    return `${name}#${count}`;
  });
}

export function toNames(columns: readonly TableColumn[]): readonly string[] {
  return columns.map(({ name }) => name);
}

export function findIndex(
  items: readonly { readonly id: string }[],
  id: string | undefined,
): number {
  return items.findIndex((item) => item.id === id);
}

/** place に入れる行の番号。0から数える。その行がなければ undefined。 */
function findPlaceIndex(rows: readonly TableRow[], place?: RowPlace): number | undefined {
  const index = findIndex(rows, place?.rowId);
  if (index === -1) return undefined;
  return place?.side === "below" ? index + 1 : index;
}
