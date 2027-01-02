import { useState } from "react";
import type { Table } from "../../../../entities/table";
import { toShownRows, type TableFilters, type TableSort } from "./table-rows";

/** 一度に描く行の数。多すぎると、文字を打つのも遅くなる。 */
const pageSize = 300;

/** 検索、絞り込み、並べ替え。見た目だけを変え、ファイルには残さない。 */
export function useTableState(table: Table, checkboxes: ReadonlySet<string>) {
  const [query, setQuery] = useState("");
  const [filters, setFilters] = useState<TableFilters>(new Map());
  const [sort, setSort] = useState<TableSort>();
  const [limit, setLimit] = useState(pageSize);
  const matched = toShownRows(table, { checkboxes, filters, query, sort });
  const showRowCount = (count: number) => {
    setLimit((current) => Math.max(current, count));
  };
  const showAll = () => {
    setQuery("");
    setFilters(new Map());
  };

  return {
    filters,
    hiddenCount: Math.max(0, matched.length - limit),
    isNarrowed: query.trim() !== "" || table.columns.some(({ id }) => filters.has(id)),
    /** 検索と絞り込みに合う行のすべて。まだ描いていない行も含む。 */
    matched,
    query,
    rows: matched.slice(0, limit),
    setQuery,
    setSort,
    /** 絞り込みに使う値を選ぶ。1つもなければ、その列では絞り込まない。 */
    setFilter: (columnId: string, values: ReadonlySet<string>) => {
      setFilters((current) => {
        const next = new Map(current);
        if (values.size === 0) next.delete(columnId);
        else next.set(columnId, values);
        return next;
      });
    },
    showAll,
    /** 足した行が、絞り込みや行の数で隠れないようにする。number は、足した行の番号。 */
    showNewRow: (number: number) => {
      showAll();
      showRowCount(number);
    },
    /** その番号の行を描く。検索と絞り込みで隠れているときだけ、それをやめる。 */
    showRow: (number: number) => {
      const isHidden = matched.every((row) => row.number !== number);
      if (isHidden) showAll();
      const shown = isHidden
        ? toShownRows(table, { checkboxes, filters: new Map(), query: "", sort })
        : matched;
      const index = shown.findIndex((row) => row.number === number);
      showRowCount(Math.ceil((index + 1) / pageSize) * pageSize);
    },
    showMore: () => {
      setLimit((current) => current + pageSize);
    },
    sort: table.columns.some(({ id }) => id === sort?.columnId) ? sort : undefined,
  };
}

export type TableState = ReturnType<typeof useTableState>;
