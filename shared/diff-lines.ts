/** コメントを付けた差分の行と、差分の中の場所を結ぶ。 */
import type { z } from "zod";
import type { DiffLinesTargetSchema } from "./comment-line-schemas.ts";
import type { DiffFile, DiffLine } from "./diff-text.ts";
import {
  DiffRowIndexSchema,
  type DiffLineText,
  type DiffPath,
  type DiffRowIndex,
} from "./diff-values.ts";

export type DiffLinesTarget = z.infer<typeof DiffLinesTargetSchema>;

/** 差分の1行。塊の始まりの行（`@@`）は heading。 */
export type DiffRow = DiffLine | { readonly kind: "heading"; readonly text: DiffLineText };

/** 行の並びの中の、続いた所。to も含む。 */
export type DiffRowRange = { readonly from: DiffRowIndex; readonly to: DiffRowIndex };

type LinePlace = Pick<DiffLinesTarget, "line" | "side">;

/** ファイルの差分を、上から並べた行。 */
export function toDiffRows({ hunks }: Pick<DiffFile, "hunks">): readonly DiffRow[] {
  return hunks.flatMap(({ heading, lines }): readonly DiffRow[] => [
    { kind: "heading", text: heading },
    ...lines,
  ]);
}

/** 続いた行を指す。行番号のある行がなければ undefined。端の見出しなどは除く。 */
export function toDiffLinesTarget(
  path: DiffPath,
  rows: readonly DiffRow[],
): DiffLinesTarget | undefined {
  const places = rows.flatMap((row) => toLinePlace(row) ?? []);
  const [start] = places;
  const end = places.at(-1);
  if (start === undefined || end === undefined) return undefined;
  const isOne = places.length === 1;
  return {
    ...(isOne ? {} : { endLine: end.line }),
    ...(isOne || end.side === start.side ? {} : { endSide: end.side }),
    line: start.line,
    path,
    side: start.side,
  };
}

/** コメントを付けた行のある所。差分が作り直されて、行がなくなっていれば undefined。 */
export function findDiffRows(
  rows: readonly DiffRow[],
  { endLine, endSide, line, side }: DiffLinesTarget,
): DiffRowRange | undefined {
  const start = findRow(rows, { line, side });
  const end =
    endLine === undefined ? start : findRow(rows, { line: endLine, side: endSide ?? side });
  if (start === undefined || end === undefined) return undefined;
  // AI が逆の順に書いても読めるようにする。
  return start <= end ? { from: start, to: end } : { from: end, to: start };
}

function findRow(rows: readonly DiffRow[], { line, side }: LinePlace): DiffRowIndex | undefined {
  const index = rows.findIndex((row) => row.kind !== "heading" && row[side] === line);
  return DiffRowIndexSchema.safeParse(index).data;
}

/** 消した行のほかは、変更後の行番号で指す。 */
function toLinePlace(row: DiffRow): LinePlace | undefined {
  if (row.kind === "heading") return undefined;
  if (row.after !== undefined) return { line: row.after, side: "after" };
  return row.before === undefined ? undefined : { line: row.before, side: "before" };
}
