import { Button, TextInput } from "@mantine/core";
import { FilterX, Plus, Search } from "lucide-react";
import { useState } from "react";
import { t } from "../../../../shared/lib/i18n";
import { TitleInput } from "../common/title-input";
import type { TableState } from "./use-table-state";

type TableToolbarProps = {
  readonly onAddColumn: (name: string) => void;
  readonly onAddRow: () => void;
  readonly rowCount: number;
  readonly state: TableState;
};

/** 表の上の帯。検索と、行や列を足すボタン。 */
export function TableToolbar({ onAddColumn, onAddRow, rowCount, state }: TableToolbarProps) {
  const { isNarrowed, matchedCount, query, setQuery, showAll } = state;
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
      <Button {...look} leftSection={<Plus size={14} />} onClick={onAddRow}>
        {t("行を追加")}
      </Button>
      <NewColumn onAdd={onAddColumn} />
      <span aria-live="polite" className="table-count">
        {isNarrowed ? t("{0}件 / 全{1}件", matchedCount, rowCount) : t("全{0}件", rowCount)}
      </span>
      {isNarrowed && (
        <Button {...look} leftSection={<FilterX size={14} />} onClick={showAll}>
          {t("すべての行を表示")}
        </Button>
      )}
    </div>
  );
}

export function NewColumn({ onAdd }: { readonly onAdd: (name: string) => void }) {
  const [isAdding, setIsAdding] = useState(false);
  return isAdding ? (
    <TitleInput
      label={t("列の名前")}
      title=""
      onClose={() => {
        setIsAdding(false);
      }}
      onRename={onAdd}
    />
  ) : (
    <Button
      color="gray"
      leftSection={<Plus size={14} />}
      size="compact-sm"
      variant="subtle"
      onClick={() => {
        setIsAdding(true);
      }}
    >
      {t("列を追加")}
    </Button>
  );
}
