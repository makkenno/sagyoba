import { expect, it } from "vite-plus/test";
import {
  alignCell,
  duplicateCell,
  insertCell,
  isEmptyRow,
  moveCell,
  readAlign,
  removeCell,
  toEmptyRow,
  toTableSource,
} from "./table-lines";

function apply(row: string, edit: ReturnType<typeof insertCell>) {
  return edit === undefined ? row : row.slice(0, edit.from) + edit.insert + row.slice(edit.to);
}

it.each([
  ["| a | b |", 0, "", "|  | a | b |"],
  ["| a | b |", 1, "", "| a |  | b |"],
  ["| a | b |", 2, "", "| a | b |  |"],
  ["| --- | --- |", 2, "---", "| --- | --- | --- |"],
  ["a | b", 0, "", "|  |a | b"],
  ["a | b", 2, "", "a | b |  |"],
  ["| a |", 2, "", "| a |"],
  [String.raw`| a \| b |`, 1, "", String.raw`| a \| b |  |`],
])("adds a cell and leaves the others as written: %j at %i", (row, index, content, after) => {
  expect(apply(row, insertCell(row, index, content))).toBe(after);
});

it.each([
  ["| a | b |", 0, "| b |"],
  ["|a|  b  |", 1, "|a|"],
  ["a | b", 1, "| a |"],
  ["--- | ---", 0, "| --- |"],
  ["| a | b", 1, "| a "],
  ["| a |", 1, "| a |"],
])("removes a cell: %j at %i", (row, index, after) => {
  expect(apply(row, removeCell(row, index))).toBe(after);
});

it("copies a cell to its right", () => {
  expect(apply("| a | b |", duplicateCell("| a | b |", 0))).toBe("| a | a | b |");
  expect(apply("| a | b |", duplicateCell("| a | b |", 1))).toBe("| a | b | b |");
  expect(apply("| a |  |", duplicateCell("| a |  |", 1))).toBe("| a |  |  |");
});

it("writes and reads how a column is aligned, keeping its width", () => {
  const row = "| ----- | --- |";
  expect(apply(row, alignCell(row, 0, "center"))).toBe("| :---: | --- |");
  expect(apply(row, alignCell(row, 1, "right"))).toBe("| ----- | --: |");
  expect(apply(row, alignCell(row, 1, "left"))).toBe("| ----- | :-- |");
  expect([":-:", ":--", "--:", "---"].map((mark) => readAlign(`| ${mark} |`, 0))).toEqual([
    "center",
    "left",
    "right",
    undefined,
  ]);
});

it("knows an empty row", () => {
  expect(toEmptyRow(2)).toBe("|  |  |");
  expect(isEmptyRow(toEmptyRow(2))).toBe(true);
  expect(isEmptyRow("|  | a |")).toBe(false);
});

it.each([
  ["| a | b | c |", 0, 2, "| b | c | a |"],
  ["| a | b | c |", 2, 0, "| c | a | b |"],
  ["| a | b |", 0, 2, "| b |  | a |"],
  ["| a |", 1, 2, "| a |"],
  ["|a|  b  |", 0, 1, "|  b  |a|"],
  ["a | b", 0, 1, "| b | a |"],
  ["| a |  |", 1, 0, "|  | a |"],
  [String.raw`| a \| b | c |`, 1, 0, String.raw`| c | a \| b |`],
  ["| --- | --: |", 1, 0, "| --: | --- |"],
])("moves a cell and leaves the others as written: %j from %i to %i", (row, from, to, after) => {
  expect(apply(row, moveCell(row, from, to))).toBe(after);
});

it("writes copied cells as a table with the first row as its header", () => {
  expect(toTableSource([["a", "b|c"], ["1\n2"]])).toBe(
    String.raw`| a | b\|c |` + "\n| --- | --- |\n| 1 2 |  |",
  );
});
