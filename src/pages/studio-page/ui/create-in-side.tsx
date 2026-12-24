import { ActionIcon, Menu, Tooltip } from "@mantine/core";
import { Columns2, MessagesSquare, NotebookText, SquareKanban, Workflow } from "lucide-react";
import { Fragment, useState } from "react";
import { t } from "../../../shared/lib/i18n";
import {
  flowchartCreationOptions,
  pullRequestOptionId,
} from "../model/flowchart-editor/flowchart-creation-options";
import type { useStudioFiles } from "../model/flowchart-editor/use-studio-files";
import { useIsOverlay } from "../model/studio-tools/use-panel-layout";

type CreateInSideProps = {
  readonly filesState: Pick<
    ReturnType<typeof useStudioFiles>,
    "createFileInSide" | "selectedStudioFile"
  >;
};

/**
 * 種類を選ぶと、すぐ右に作って開く、上の帯のボタン。
 * 並べているときは、3つ目が開くように見えるので出さない。
 */
export function CreateInSide({ filesState }: CreateInSideProps) {
  const { createFileInSide, selectedStudioFile } = filesState;
  const [isOpen, setIsOpen] = useState(false);
  // 狭い画面では並べないので、右には作らない。
  const isOverlay = useIsOverlay();
  if (isOverlay || selectedStudioFile === undefined) return false;

  return (
    <Menu
      opened={isOpen}
      position="bottom-end"
      returnFocus={false}
      shadow="md"
      onChange={setIsOpen}
    >
      <Menu.Target>
        <Tooltip disabled={isOpen} label={t("右に新規作成")}>
          <ActionIcon aria-label={t("右に新規作成")} color="gray" size="md" variant="subtle">
            <Columns2 size={16} />
          </ActionIcon>
        </Tooltip>
      </Menu.Target>
      <KindDropdown onCreate={(templateId) => void createFileInSide(templateId)} />
    </Menu>
  );
}

function KindDropdown({ onCreate }: { readonly onCreate: (templateId: string) => void }) {
  return (
    <Menu.Dropdown className="create-in-side-menu">
      <Menu.Label>{t("右に新規作成")}</Menu.Label>
      {sideOptions.map(({ id, title }) => (
        <Fragment key={id}>
          {id === firstC4Id && <Menu.Divider />}
          <Menu.Item
            leftSection={<KindIcon id={id} />}
            onClick={() => {
              onCreate(id);
            }}
          >
            {title}
          </Menu.Item>
        </Fragment>
      ))}
    </Menu.Dropdown>
  );
}

/** PR の差分は URL を聞くので、選ぶだけで作るこのメニューには出さない。 */
const sideOptions = flowchartCreationOptions.filter(({ id }) => id !== pullRequestOptionId);

const firstC4Id = flowchartCreationOptions.find(({ id }) => id.startsWith("c4-"))?.id;

/** 一覧の印（diagram-kind-icon.tsx）とそろえる。 */
function KindIcon({ id }: { readonly id: string }) {
  if (id === "chat") return <MessagesSquare aria-hidden="true" size={14} />;
  if (id === "markdown") return <NotebookText aria-hidden="true" size={14} />;
  if (id === "kanban") return <SquareKanban aria-hidden="true" size={14} />;
  return <Workflow aria-hidden="true" size={14} />;
}
