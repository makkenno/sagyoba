import { describe, expect, it } from "vite-plus/test";
import { DiffLinesTargetSchema } from "./comment-line-schemas.ts";
import { findDiffRows, toDiffLinesTarget, toDiffRows } from "./diff-lines.ts";
import { readDiffFiles } from "./diff-text.ts";

const [file] = readDiffFiles(`--- a/a.ts
+++ b/a.ts
@@ -4,3 +4,3 @@
 kept
-old
+next
 last
@@ -20 +20 @@
-second
+third
`);
const rows = toDiffRows(file);

describe("lines of a diff", () => {
  it.each([
    ["an unchanged line", [1, 1], [1, 1], { line: 4, side: "after" }],
    ["a removed line", [2, 2], [2, 2], { line: 5, side: "before" }],
    [
      "lines on both sides",
      [2, 3],
      [2, 3],
      { endLine: 5, endSide: "after", line: 5, side: "before" },
    ],
    [
      "lines without the headings at the ends",
      [0, 5],
      [1, 4],
      { endLine: 6, line: 4, side: "after" },
    ],
    ["lines over a heading", [4, 7], [4, 7], { endLine: 20, line: 6, side: "after" }],
  ] as const)("points at %s, and finds them again", (_what, selected, [from, to], place) => {
    const on = DiffLinesTargetSchema.parse({ ...place, path: "a.ts" });
    expect(toDiffLinesTarget(file.path, rows.slice(selected[0], selected[1] + 1))).toEqual(on);
    expect(findDiffRows(rows, on)).toEqual({ from, to });
  });

  it("does not point at a heading, and does not find lines that are gone", () => {
    expect(toDiffLinesTarget(file.path, rows.slice(0, 1))).toBeUndefined();
    const gone = DiffLinesTargetSchema.parse({ endLine: 9, line: 4, path: "a.ts", side: "after" });
    expect(findDiffRows(rows, gone)).toBeUndefined();
  });

  it("finds lines that AI wrote in the other order", () => {
    const on = DiffLinesTargetSchema.parse({ endLine: 4, line: 6, path: "a.ts", side: "after" });
    expect(findDiffRows(rows, on)).toEqual({ from: 1, to: 4 });
  });
});
