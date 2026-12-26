import { assert, constantFrom, property, string } from "fast-check";
import { describe, expect, it } from "vite-plus/test";
import { decodeCell, encodeCell, readCopiedCells } from "./table-cells";
import { editTableDocument, importTableDocument } from "./table-document";
import {
  addTableColumn,
  addTableRow,
  moveTableColumn,
  pasteTableCells,
  readTable,
  removeTableColumn,
  removeTableRow,
  renameTableColumn,
  setTableCell,
} from "./table-text";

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
    const { columns, rows } = readTable(text);
    expect(columns.map(({ name }) => name)).toStrictEqual(["名前", "状態"]);
    expect(rows.map(({ cells, number }) => [number, cells])).toStrictEqual([
      [1, ["りんご", "済み"]],
      [2, ["みかん", ""]],
    ]);
    expect(readTable("")).toStrictEqual({ columns: [], rows: [] });
  });

  it("tells rows and columns with the same name apart", () => {
    const { columns, rows } = readTable("a\ta\nx\t1\nx\t2\n");
    expect(new Set(columns.map(({ id }) => id)).size).toBe(2);
    expect(setTableCell(rows[1].id, columns[1].id, "3")("a\ta\nx\t1\nx\t2\n")).toBe(
      "a\ta\nx\t1\nx\t3\n",
    );
  });

  it("changes only the line of the edited cell", () => {
    expect(setTableCell("みかん#0", "状態#0", "a\nb")(text)).toBe(
      "名前\t状態\nりんご\t済み\nみかん\ta\\nb\n",
    );
    expect(setTableCell("みかん#0", "状態#0", "")(text)).toBe(text);
    expect(setTableCell("ない#0", "状態#0", "x")(text)).toBe(text);
  });

  it("does not give two rows the same name", () => {
    expect(setTableCell("みかん#0", "名前#0", "りんご")(text)).toContain("\nりんご (2)\n");
    expect(setTableCell("みかん#0", "名前#0", " ")(text)).toBe("名前\t状態\nりんご\t済み\n\n");
  });

  it("adds and removes rows and columns", () => {
    expect(addTableRow()(text)).toBe(`${text}\t\n`);
    expect(removeTableRow("りんご#0")(text)).toBe("名前\t状態\nみかん\n");
    expect(addTableColumn("状態")(text)).toBe(text.replace("状態", "状態\t状態 (2)"));
    expect(renameTableColumn("状態#0", "進み")(text)).toBe(text.replace("状態", "進み"));
    expect(removeTableColumn("名前#0")(text)).toBe("状態\n済み\n\n");
    expect(removeTableColumn("a#0")("a\nx\n")).toBe("");
    expect(addTableColumn("a")("")).toBe("a\n");
  });

  it("moves a column with its cells, but not the names of the rows", () => {
    const wide = "名前\ta\tb\tc\nx\t1\t2\t3\ny\t1\nz\n";
    expect(moveTableColumn("a#0", 3)(wide)).toBe("名前\tb\tc\ta\nx\t2\t3\t1\ny\t\t\t1\nz\n");
    expect(moveTableColumn("c#0", 1)(wide)).toBe("名前\tc\ta\tb\nx\t3\t1\t2\ny\t\t1\t\nz\n");
    expect(moveTableColumn("a#0", 0)(wide)).toBe(wide);
    expect(moveTableColumn("a#0", 4)(wide)).toBe(wide);
    expect(moveTableColumn("名前#0", 2)(wide)).toBe(wide);
    expect(moveTableColumn("ない#0", 2)(wide)).toBe(wide);
  });

  it("pastes into the rows in the shown order, and adds what is missing", () => {
    const paste = pasteTableCells({ columnId: "状態#0", rowIds: ["みかん#0", "りんご#0"] }, [
      ["1", "x"],
      ["2"],
      ["3"],
    ]);
    expect(paste(text)).toBe("名前\t状態\t列 3\nりんご\t2\nみかん\t1\tx\n\t3\t\n");
  });

  it("uses the first pasted line as the header of an empty table", () => {
    expect(pasteTableCells(undefined, [["a", ""], ["x", "1"], ["x"]])("")).toBe(
      "a\t列 2\nx\t1\nx (2)\t\n",
    );
  });

  it("keeps the line breaks of the file", () => {
    const document = importTableDocument("a\tb\r\nx\t1\r\n");
    expect(editTableDocument(document, setTableCell("x#0", "b#0", "2")).text).toBe(
      "a\tb\r\nx\t2\r\n",
    );
    expect(editTableDocument(document, (same) => same)).toBe(document);
  });
});
