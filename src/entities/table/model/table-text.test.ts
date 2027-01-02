import { assert, constantFrom, property, string } from "fast-check";
import { describe, expect, it } from "vite-plus/test";
import { decodeCell, encodeCell, readCopiedCells } from "./table-cells";
import {
  addTableRow,
  duplicateTableRow,
  moveTableRows,
  pasteTableCells,
  readTable,
  removeTableRows,
  setTableCell,
  type TableEdit,
} from "./table-text";
import {
  addTableColumn,
  duplicateTableColumn,
  moveTableColumn,
  removeTableColumn,
  renameTableColumn,
} from "./table-columns";

const text = "名前\t状態\nりんご\t済み\nみかん\n";

describe("cells", () => {
  it("keeps any text in one cell of one line", () => {
    const unit = constantFrom("\\", "n", "t", "\n", "\t", "a", '"');
    assert(
      property(string({ unit }), (value) => {
        const written = encodeCell(value);
        expect(written).not.toMatch(/[\n\t]/u);
        expect(decodeCell(written)).toBe(value);
      }),
    );
  });

  it("leaves a backslash that cannot be misread as it is", () => {
    expect(encodeCell(String.raw`C:\work`)).toBe(String.raw`C:\work`);
  });

  it("reads cells copied from a spreadsheet", () => {
    expect(readCopiedCells('a\t"1行目\n2行目"\r\n"言""葉"\t\r\n')).toStrictEqual([
      ["a", "1行目\n2行目"],
      ['言"葉', ""],
    ]);
    expect(readCopiedCells('5" 画面\tb')).toStrictEqual([['5" 画面', "b"]]);
    expect(readCopiedCells("a\n\nb")).toStrictEqual([["a"], [""], ["b"]]);
    expect(readCopiedCells("a\t")).toStrictEqual([["a", ""]]);
  });
});

describe("table", () => {
  it("fills in the missing cells and numbers the rows", () => {
    const { columns, rows } = readTable({ text });
    expect(columns.map(({ name }) => name)).toStrictEqual(["名前", "状態"]);
    expect(rows.map(({ cells, number }) => [number, cells])).toStrictEqual([
      [1, ["りんご", "済み"]],
      [2, ["みかん", ""]],
    ]);
    expect(readTable({ text: "" })).toStrictEqual({ columns: [], nameIndex: 0, rows: [] });
  });

  it("tells rows and columns with the same name apart", () => {
    const { columns, rows } = readTable({ text: "a\ta\nx\t1\nx\t2\n" });
    expect(new Set(columns.map(({ id }) => id)).size).toBe(2);
    expect(setTableCell(rows[1].id, columns[1].id, "3")({ text: "a\ta\nx\t1\nx\t2\n" }).text).toBe(
      "a\ta\nx\t1\nx\t3\n",
    );
  });

  it("changes only the line of the edited cell", () => {
    expect(setTableCell("みかん#0", "状態#0", "a\nb")({ text }).text).toBe(
      "名前\t状態\nりんご\t済み\nみかん\ta\\nb\n",
    );
    expect(setTableCell("みかん#0", "状態#0", "")({ text }).text).toBe(text);
    expect(setTableCell("ない#0", "状態#0", "x")({ text }).text).toBe(text);
  });

  it("does not give two rows the same name", () => {
    expect(setTableCell("みかん#0", "名前#0", "りんご")({ text }).text).toContain("\nりんご (2)\n");
    expect(setTableCell("みかん#0", "名前#0", " ")({ text }).text).toBe(
      "名前\t状態\nりんご\t済み\n\n",
    );
  });

  it("adds and removes rows and columns", () => {
    expect(addTableRow()({ text }).text).toBe(`${text}\t\n`);
    expect(removeTableRows(new Set(["りんご#0"]))({ text }).text).toBe("名前\t状態\nみかん\n");
    expect(addTableColumn("状態")({ text }).text).toBe(text.replace("状態", "状態\t状態 (2)"));
    expect(renameTableColumn("状態#0", "進み")({ text }).text).toBe(text.replace("状態", "進み"));
    expect(removeTableColumn("名前#0")({ text }).text).toBe("状態\n済み\n\n");
    expect(removeTableColumn("a#0")({ text: "a\nx\n" }).text).toBe("");
    expect(addTableColumn("a")({ text: "" }).text).toBe("a\n");
  });

  it("adds a column between columns", () => {
    expect(addTableColumn("数", 1)({ text }).text).toBe("名前\t数\t状態\nりんご\t\t済み\nみかん\n");
    expect(addTableColumn("数", 0)({ text })).toStrictEqual({
      nameColumn: "名前",
      text: "数\t名前\t状態\n\tりんご\t済み\n\tみかん\n",
    });
    expect(addTableColumn("数", 9)({ text }).text).toBe("名前\t状態\t数\nりんご\t済み\nみかん\n");
  });

  it("duplicates a column next to it with a name of its own", () => {
    expect(duplicateTableColumn("状態#0")({ text }).text).toBe(
      "名前\t状態\t状態 (2)\nりんご\t済み\t済み\nみかん\n",
    );
    expect(duplicateTableColumn("ない#0")({ text }).text).toBe(text);
  });

  it("moves a column with its cells", () => {
    const wide = "名前\ta\tb\tc\nx\t1\t2\t3\ny\t1\nz\n";
    expect(moveTableColumn("a#0", 3)({ text: wide }).text).toBe(
      "名前\tb\tc\ta\nx\t2\t3\t1\ny\t\t\t1\nz\n",
    );
    expect(moveTableColumn("c#0", 1)({ text: wide }).text).toBe(
      "名前\tc\ta\tb\nx\t3\t1\t2\ny\t\t1\t\nz\n",
    );
    expect(moveTableColumn("a#0", -1)({ text: wide }).text).toBe(wide);
    expect(moveTableColumn("a#0", 4)({ text: wide }).text).toBe(wide);
    expect(moveTableColumn("ない#0", 2)({ text: wide }).text).toBe(wide);
  });

  it("pastes into the rows in the shown order, and adds what is missing", () => {
    const paste = pasteTableCells({ columnId: "状態#0", rowIds: ["みかん#0", "りんご#0"] }, [
      ["1", "x"],
      ["2"],
      ["3"],
    ]);
    expect(paste({ text }).text).toBe("名前\t状態\t列 3\nりんご\t2\nみかん\t1\tx\n\t3\t\n");
  });

  it("uses the first pasted line as the header of an empty table", () => {
    expect(pasteTableCells(undefined, [["a", ""], ["x", "1"], ["x"]])({ text: "" }).text).toBe(
      "a\t列 2\nx\t1\nx (2)\t\n",
    );
  });
});

describe("order of rows", () => {
  it("adds a row between rows", () => {
    expect(addTableRow({ rowId: "りんご#0", side: "above" })({ text }).text).toBe(
      "名前\t状態\n\t\nりんご\t済み\nみかん\n",
    );
    expect(addTableRow({ rowId: "りんご#0", side: "below" })({ text }).text).toBe(
      "名前\t状態\nりんご\t済み\n\t\nみかん\n",
    );
    expect(addTableRow({ rowId: "ない#0", side: "above" })({ text }).text).toBe(`${text}\t\n`);
  });

  it("duplicates a row below it with a name of its own, and keeps the rest as written", () => {
    const written = "名前\t状態\na\tx\\ny\tz\na (2)\n\t1\n";
    const duplicate = (rowId: string) => duplicateTableRow(rowId)({ text: written }).text;
    expect(duplicate("a#0")).toBe(written.replace("a (2)", "a (3)\tx\\ny\tz\na (2)"));
    expect(duplicate("#0")).toBe(`${written}\t1\n`);
    expect(duplicate("ない#0")).toBe(written);
  });

  it("moves a row next to another row, and keeps every line as it is written", () => {
    const long = "名前\t状態\na\t1\nb\nc\t3\n";
    const move = (rowId: string, target: string, side: "above" | "below") =>
      moveTableRows(new Set([rowId]), { rowId: target, side })({ text: long }).text;
    expect(move("a#0", "c#0", "below")).toBe("名前\t状態\nb\nc\t3\na\t1\n");
    expect(move("a#0", "c#0", "above")).toBe("名前\t状態\nb\na\t1\nc\t3\n");
    expect(move("c#0", "a#0", "above")).toBe("名前\t状態\nc\t3\na\t1\nb\n");
    expect(move("b#0", "a#0", "below")).toBe(long);
    expect(move("b#0", "c#0", "above")).toBe(long);
    expect(move("b#0", "b#0", "below")).toBe(long);
    expect(move("ない#0", "a#0", "above")).toBe(long);
    expect(move("a#0", "ない#0", "above")).toBe(long);
  });

  it("moves and removes several rows at once, and keeps every line as it is written", () => {
    const long = "名前\t状態\na\t1\nb\nc\t3\nd\n";
    const move = (ids: readonly string[], target: string, side: "above" | "below") =>
      moveTableRows(new Set(ids), { rowId: target, side })({ text: long }).text;
    expect(move(["a#0", "c#0"], "d#0", "below")).toBe("名前\t状態\nb\nd\na\t1\nc\t3\n");
    expect(move(["d#0", "b#0"], "a#0", "above")).toBe("名前\t状態\nb\nd\na\t1\nc\t3\n");
    expect(move(["a#0", "b#0"], "b#0", "above")).toBe(long);
    expect(removeTableRows(new Set(["a#0", "c#0"]))({ text: long }).text).toBe(
      "名前\t状態\nb\nd\n",
    );
    expect(removeTableRows(new Set(["ない#0"]))({ text: long }).text).toBe(long);
    expect(removeTableRows(new Set(["a#0", "b#0", "c#0", "d#0"]))({ text: long }).text).toBe(
      "名前\t状態\n",
    );
  });
});

describe("the column with the names of the rows", () => {
  const source = { text: "名前\t済み\nりんご\ttrue\nみかん\ttrue\n" };
  const moved = moveTableColumn("名前#0", 1)(source);

  it("stays the same when it moves, and keeps the rows", () => {
    expect(moved).toStrictEqual({
      nameColumn: "名前",
      text: "済み\t名前\ntrue\tりんご\ntrue\tみかん\n",
    });
    const readRows = (from: typeof source) =>
      readTable(from).rows.map(({ id, name, writtenName }) => [id, name, writtenName]);
    expect(readRows(moved)).toStrictEqual(readRows(source));
    expect(moveTableColumn("済み#0", 1)(moved)).toStrictEqual({ ...source, nameColumn: undefined });
  });

  const readName = (edit: TableEdit) => {
    const { columns, nameIndex } = readTable(edit(moved));
    return columns[nameIndex].name;
  };

  it("is followed when the columns around it change", () => {
    expect(readName(addTableColumn("数", 0))).toBe("名前");
    expect(readName(duplicateTableColumn("済み#0"))).toBe("名前");
    expect(readName(duplicateTableColumn("名前#0"))).toBe("名前");
    expect(readName(renameTableColumn("名前#0", "題名"))).toBe("題名");
    expect(readName(removeTableColumn("済み#0"))).toBe("名前");
    expect(readName(removeTableColumn("名前#0"))).toBe("済み");
  });

  it("keeps its values different from each other, and not those of the first column", () => {
    expect(setTableCell("みかん#0", "名前#0", "りんご")(moved).text).toContain("\tりんご (2)\n");
    expect(setTableCell("みかん#0", "済み#0", "x")(moved).text).toContain("\nx\tみかん\n");
    expect(duplicateTableRow("りんご#0")(moved).text).toContain("\ntrue\tりんご (2)\n");
  });

  it("is the first column when the named one is gone", () => {
    expect(readTable({ ...source, nameColumn: "ない" }).nameIndex).toBe(0);
  });
});
