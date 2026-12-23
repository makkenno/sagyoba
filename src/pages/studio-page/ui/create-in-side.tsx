import { ActionIcon, Menu, Tooltip, UnstyledButton } from "@mantine/core";
import { MessagesSquare, NotebookText, Plus, SquareKanban, Workflow } from "lucide-react";
import { Fragment, useState } from "react";
import { t } from "../../../shared/lib/i18n";
import { flowchartCreationOptions } from "../model/flowchart-editor/flowchart-creation-options";
import type { useStudioFiles } from "../model/flowchart-editor/use-studio-files";
import { useIsOverlay } from "../model/studio-tools/use-panel-layout";
import "./create-in-side.css";

type CreateInSideProps = {
  readonly filesState: Pick<
    ReturnType<typeof useStudioFiles>,
    "createFileInSide" | "selectedStudioFile" | "side"
  >;
};

/**
 * 種類を選ぶと、すぐ右に作って開くボタン。並べていないときは画面の右端の取っ手、
 * 並べているときは右の名前の横のボタンになり、右のものを新しいものに替える。
 */
export function CreateInSide({ filesState }: CreateInSideProps) {
  const { createFileInSide, selectedStudioFile, side } = filesState;
  const [isOpen, setIsOpen] = useState(false);
  // 狭い画面では並べないので、右には作らない。
  const isOverlay = useIsOverlay();
  if (isOverlay || selectedStudioFile === undefined) return false;
  const isSplit = side.document !== undefined;

  return (
    <Menu
      opened={isOpen}
      position={isSplit ? "bottom-end" : "left"}
      returnFocus={false}
      shadow="md"
      onChange={setIsOpen}
    >
      <Menu.Target>
        <Tooltip disabled={isOpen} label={t("右に新規作成")} position={isSplit ? "bottom" : "left"}>
          {isSplit ? (
            <ActionIcon
              aria-label={t("右に新規作成")}
              className="create-in-side-button"
              color="gray"
              size="sm"
              variant="subtle"
            >
              <Plus size={16} />
            </ActionIcon>
          ) : (
            <UnstyledButton aria-label={t("右に新規作成")} className="create-in-side-handle">
              <Plus aria-hidden="true" size={16} />
            </UnstyledButton>
          )}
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
      {flowchartCreationOptions.map(({ id, title }) => (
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

const firstC4Id = flowchartCreationOptions.find(({ id }) => id.startsWith("c4-"))?.id;

/** 一覧の印（diagram-kind-icon.tsx）とそろえる。 */
function KindIcon({ id }: { readonly id: string }) {
  if (id === "chat") return <MessagesSquare aria-hidden="true" size={14} />;
  if (id === "markdown") return <NotebookText aria-hidden="true" size={14} />;
  if (id === "kanban") return <SquareKanban aria-hidden="true" size={14} />;
  return <Workflow aria-hidden="true" size={14} />;
}
