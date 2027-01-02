import { Button } from "@mantine/core";
import { Plus } from "lucide-react";
import { useState } from "react";
import { t } from "../../../../shared/lib/i18n";
import { TitleInput } from "../../../../shared/ui/editable-title";

/** ボードの右端の、列を足すボタン。 */
export function NewColumn({ onAdd }: { readonly onAdd: (title: string) => void }) {
  const [isAdding, setIsAdding] = useState(false);
  return (
    <div className="kanban-new-column">
      {isAdding ? (
        <TitleInput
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
      )}
    </div>
  );
}
