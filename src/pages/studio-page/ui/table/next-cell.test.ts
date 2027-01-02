import { describe, expect, it } from "vite-plus/test";
import { readTable } from "../../../../entities/table";
import { findNextCell, toCellPlace } from "./next-cell";

const text = "名前\t数\na\t1\nb\t2\nc\t3\n";
const { rows } = readTable({ text });
// 2行目を隠して、3行目、1行目の順に並べた画面。
const shown = { canAdd: true, columnCount: 2, rows: [rows[2], rows[0]] };

describe("findNextCell", () => {
  it("follows the order of the rows on the screen", () => {
    expect(findNextCell({ column: 1, row: 0 }, "next", shown)).toStrictEqual({ column: 0, row: 3 });
    expect(findNextCell({ column: 1, row: 3 }, "down", shown)).toStrictEqual({ column: 1, row: 1 });
    expect(findNextCell({ column: 0, row: 1 }, "left", shown)).toStrictEqual({ column: 1, row: 3 });
    expect(findNextCell({ column: 0, row: 3 }, "up", shown)).toStrictEqual({ column: 0, row: 0 });
  });

  it("stays at the edges, and adds a row only with Tab", () => {
    const last = { column: 1, row: 1 };
    expect(findNextCell(last, "next", shown)).toBe("added");
    expect(findNextCell(last, "next", { ...shown, canAdd: false })).toBeUndefined();
    expect(findNextCell(last, "right", shown)).toBeUndefined();
    expect(findNextCell(last, "down", shown)).toBeUndefined();
    expect(findNextCell({ column: 0, row: 0 }, "left", shown)).toBeUndefined();
    expect(findNextCell(last, "stay", shown)).toBeUndefined();
  });
});

describe("toCellPlace", () => {
  it("finds the cell in the edited table", () => {
    expect(toCellPlace({ text }, { column: 1, row: 2 })).toStrictEqual({
      columnId: "数#0",
      rowId: "b#0",
    });
    expect(toCellPlace({ text }, { column: 1, row: 0 })).toStrictEqual({
      columnId: "数#0",
      rowId: "header",
    });
    expect(toCellPlace({ text }, { column: 0, row: 9 })).toBeUndefined();
  });
});
