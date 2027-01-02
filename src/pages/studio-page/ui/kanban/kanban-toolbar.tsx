import { Button, TextInput } from "@mantine/core";
import { FilterX, Search } from "lucide-react";
import { t } from "../../../../shared/lib/i18n";
import type { ShownColumn } from "./kanban-filter";

type KanbanToolbarProps = {
  readonly columns: readonly ShownColumn[];
  readonly onChangeQuery: (query: string) => void;
  readonly query: string;
};

/** ボードの上の帯。入れた言葉を含むカードだけを残す。 */
export function KanbanToolbar({ columns, onChangeQuery, query }: KanbanToolbarProps) {
  const total = columns.reduce((sum, { cards }) => sum + cards.length, 0);
  const shown = columns.reduce((sum, { shownCards }) => sum + shownCards.length, 0);
  return (
    <div className="kanban-toolbar">
      <TextInput
        aria-label={t("カードを絞り込む")}
        leftSection={<Search size={14} />}
        placeholder={t("カードを絞り込む")}
        size="xs"
        value={query}
        onChange={(event) => {
          onChangeQuery(event.currentTarget.value);
        }}
      />
      <span aria-live="polite" className="kanban-toolbar-count">
        {query.trim() !== "" && t("{0}件 / 全{1}件", shown, total)}
      </span>
      {query.trim() !== "" && (
        <Button
          color="gray"
          leftSection={<FilterX size={14} />}
          size="compact-sm"
          variant="subtle"
          onClick={() => {
            onChangeQuery("");
          }}
        >
          {t("すべてのカードを表示")}
        </Button>
      )}
    </div>
  );
}
