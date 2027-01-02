import { decodeCell, encodeCell, toUniqueCell } from "./table-cells";
import { pad, toLines, type Lines } from "./table-lines";
import {
  findIndex,
  readTable,
  toNames,
  toText,
  type NamedLines,
  type Table,
  type TableEdit,
} from "./table-text";

/** 列を index 番目に足す。なければ最後に足す。 */
export function addTableColumn(name: string, index?: number): TableEdit {
  return editColumns((lines, { columns, nameIndex }) => {
    const unique = toUniqueCell(name, toNames(columns));
    const at = Math.min(index ?? columns.length, columns.length);
    if (unique === "") return { lines, nameIndex };
    const [header = [], ...body] = lines;
    return {
      lines: [
        pad(header, columns.length).toSpliced(at, 0, encodeCell(unique)),
        // 足す所より短い行は、値がないので、書いてあるまま残す。
        ...body.map((cells) => (cells.length > at ? cells.toSpliced(at, 0, "") : cells)),
      ],
      nameIndex: columns.length > 0 && at <= nameIndex ? nameIndex + 1 : nameIndex,
    };
  });
}

/** 列を値ごと写して、すぐ右に足す。名前は、ほかの列と重ならないように番号を付ける。 */
export function duplicateTableColumn(columnId: string): TableEdit {
  return editColumns((lines, { columns, nameIndex }) => {
    const column = findIndex(columns, columnId);
    if (column === -1) return { lines, nameIndex };
    const name = encodeCell(toUniqueCell(columns[column].name, toNames(columns)));
    const [header = [], ...body] = lines;
    return {
      lines: [
        pad(header, columns.length).toSpliced(column + 1, 0, name),
        ...body.map((cells) =>
          cells.length > column ? cells.toSpliced(column + 1, 0, cells[column]) : cells,
        ),
      ],
      nameIndex: column < nameIndex ? nameIndex + 1 : nameIndex,
    };
  });
}

export function renameTableColumn(columnId: string, name: string): TableEdit {
  return editColumns((lines, { columns, nameIndex }) => {
    const column = findIndex(columns, columnId);
    if (column === -1) return { lines, nameIndex };
    const unique = toUniqueCell(name, toNames(columns), columns[column].name);
    if (unique === "") return { lines, nameIndex };
    const header = pad(lines[0], column + 1).with(column, encodeCell(unique));
    return { lines: lines.with(0, header), nameIndex };
  });
}

/** 列を、中の値ごと toIndex 番目へ動かす。行の名前になる列は、動かしても変わらない。 */
export function moveTableColumn(columnId: string, toIndex: number): TableEdit {
  return editColumns((lines, { columns, nameIndex }) => {
    const from = findIndex(columns, columnId);
    if (from === -1 || toIndex < 0 || toIndex >= columns.length || from === toIndex)
      return { lines, nameIndex };
    const order = move(
      columns.map((_, index) => index),
      from,
      toIndex,
    );
    return {
      lines: lines.map((cells) =>
        // 動かす所より短い行は、値がないので、書いてあるまま残す。
        cells.length <= Math.min(from, toIndex)
          ? cells
          : move(pad(cells, Math.max(from, toIndex) + 1), from, toIndex),
      ),
      nameIndex: order.indexOf(nameIndex),
    };
  });
}

function move<TItem>(items: readonly TItem[], from: number, to: number): readonly TItem[] {
  return items.toSpliced(from, 1).toSpliced(to, 0, items[from]);
}

/** 列を、中の値ごと消す。最後の1列を消すと、行もなくなる。行の名前になる列を消すと、1列目に替わる。 */
export function removeTableColumn(columnId: string): TableEdit {
  return editColumns((lines, { columns, nameIndex }) => {
    const column = findIndex(columns, columnId);
    if (column === -1) return { lines, nameIndex };
    const kept = column < nameIndex ? nameIndex - 1 : nameIndex;
    return {
      lines: columns.length === 1 ? [] : lines.map((cells) => cells.toSpliced(column, 1)),
      nameIndex: column === nameIndex ? 0 : kept,
    };
  });
}

/** 列を変える。変えられないときは、edit は渡された行をそのまま返す。行の名前になる列が1列目でなくなれば、その名前を残す。 */
function editColumns(edit: (lines: Lines, table: Table) => NamedLines): TableEdit {
  return (source) => {
    const before = toLines(source.text);
    const { lines, nameIndex } = edit(before, readTable(source));
    if (lines === before) return source;
    const nameColumn = nameIndex === 0 ? undefined : decodeCell(lines[0][nameIndex]);
    return { nameColumn, text: toText(lines) };
  };
}
