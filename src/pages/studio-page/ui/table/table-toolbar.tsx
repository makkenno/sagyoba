import { Button, TextInput } from "@mantine/core";
import { FilterX, Search } from "lucide-react";
import type { TableColumn } from "../../../../entities/table";
import { t } from "../../../../shared/lib/i18n";
import { CopyMarkdownTable } from "./copy-markdown-table";
import type { TableState } from "./use-table-state";

type TableToolbarProps = {
  readonly columns: readonly TableColumn[];
  readonly rowCount: number;
  readonly state: TableState;
};

/** 表の上の帯。検索とコピー。 */
export function TableToolbar({ columns, rowCount, state }: TableToolbarProps) {
  const { isNarrowed, matched, query, setQuery, showAll } = state;
  const look = { color: "gray", size: "compact-sm", variant: "subtle" } as const;
  return (
    <div className="table-toolbar">
      <TextInput
        aria-label={t("表の中を検索")}
        leftSection={<Search size={14} />}
        placeholder={t("表の中を検索")}
        size="xs"
        value={query}
        onChange={(event) => {
          setQuery(event.currentTarget.value);
        }}
      />
      <CopyMarkdownTable table={{ columns, rows: matched }} />
      <span aria-live="polite" className="table-count">
        {isNarrowed ? t("{0}件 / 全{1}件", matched.length, rowCount) : t("全{0}件", rowCount)}
      </span>
      {isNarrowed && (
        <Button {...look} leftSection={<FilterX size={14} />} onClick={showAll}>
          {t("すべての行を表示")}
        </Button>
      )}
    </div>
  );
}
