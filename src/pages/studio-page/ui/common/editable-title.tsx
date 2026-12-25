import { UnstyledButton } from "@mantine/core";
import { useState } from "react";
import { t } from "../../../../shared/lib/i18n";
import { TitleInput } from "./title-input";
import "./editable-title.css";

type EditableTitleProps = {
  /** 名前を変えられないファイルでは undefined。 */
  readonly onRename: ((title: string) => void) | undefined;
  readonly title: string;
};

/** 画面の上に出す名前。一覧と同じように、ダブルクリックか F2 で変える。 */
export function EditableTitle({ onRename, title }: EditableTitleProps) {
  const [isRenaming, setIsRenaming] = useState(false);
  const startRenaming = () => {
    setIsRenaming(true);
  };

  if (onRename === undefined) {
    return (
      <span className="editable-title" title={t("この名前は、ファイルの名前です")}>
        {title}
      </span>
    );
  }
  if (isRenaming) {
    return (
      <div className="editable-title-input">
        <TitleInput
          title={title}
          onClose={() => {
            setIsRenaming(false);
          }}
          onRename={onRename}
        />
      </div>
    );
  }
  return (
    <UnstyledButton
      aria-keyshortcuts="F2"
      className="editable-title"
      title={t("ダブルクリックか F2 で名前を変更")}
      onDoubleClick={startRenaming}
      onKeyDown={(event) => {
        if (event.key === "F2") startRenaming();
      }}
    >
      {title}
    </UnstyledButton>
  );
}
