import { expect, it } from "vite-plus/test";
import { isBooleanColumn, readChecked } from "./table-checkbox";
import { checkTableCell } from "./table-text";

it("reads true, false, and an empty cell, and leaves other words as text", () => {
  expect(["true", "TRUE", "False", "", "済み", "1"].map((text) => readChecked(text))).toStrictEqual(
    [true, true, false, false, undefined, undefined],
  );
});

it("finds a column of booleans, but not an empty or a mixed one", () => {
  expect(isBooleanColumn(["true", "", "false"])).toBe(true);
  expect(isBooleanColumn(["", ""])).toBe(false);
  expect(isBooleanColumn(["true", "未定"])).toBe(false);
});

it("writes a boolean the way the column already does", () => {
  const check = checkTableCell("b#0", "済#0", true);
  expect(check({ text: "名前\t済\na\tFALSE\nb\n" }).text).toBe("名前\t済\na\tFALSE\nb\tTRUE\n");
  expect(check({ text: "名前\t済\na\tFalse\nb\n" }).text).toBe("名前\t済\na\tFalse\nb\tTrue\n");
  expect(check({ text: "名前\t済\na\t\nb\n" }).text).toBe("名前\t済\na\t\nb\ttrue\n");
  expect(checkTableCell("a#0", "済#0", false)({ text: "名前\t済\na\ttrue\n" }).text).toBe(
    "名前\t済\na\tfalse\n",
  );
});
