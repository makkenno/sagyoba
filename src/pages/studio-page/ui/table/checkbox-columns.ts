import { isBooleanColumn, type Table } from "../../../../entities/table";
import type { useColumnLooks } from "./use-column-looks";

/**
 * チェックボックスで出す列の ID。人が選んでいなければ、値が真偽値だけの列を選ぶ。
 * 行の名前の列は、同じ値を使えないので入れない。
 */
export function toCheckboxColumns(
  { columns, nameIndex, rows }: Table,
  read: ReturnType<typeof useColumnLooks>["read"],
): ReadonlySet<string> {
  const shown = columns.filter(
    ({ name }, index) =>
      index !== nameIndex &&
      (read("checkbox", name) ?? isBooleanColumn(rows.map(({ cells }) => cells[index]))),
  );
  return new Set(shown.map(({ id }) => id));
}
