import { t } from "../../../shared/lib/i18n";
import { Button, Group, Modal, Radio, TextInput } from "@mantine/core";
import { useMediaQuery } from "@mantine/hooks";
import { useRef, useState } from "react";
import {
  flowchartCreationOptions,
  resolveFlowchartCreationOption,
  type FlowchartCreationInput,
} from "../model/flowchart-editor/flowchart-creation-options";
import { useKeyboardHeight } from "./comments/use-keyboard-height";
import { CreationSample } from "./creation-sample";

/** スマホの縦向きと横向き。ダイアログの余白をなくし、画面いっぱいに出す。 */
const smallScreenQuery = "(max-width: 760px), (max-height: 500px)";
const readAtOnce = { getInitialValueInEffect: false };

type CreateFileModalProps = {
  readonly onClose: () => void;
  readonly onCreateFile: (input: FlowchartCreationInput) => void;
  readonly opened: boolean;
};

/** 「新規作成」の画面。どんな図になるかを、見本を見ながら選べる。 */
export function CreateFileModal({ onClose, onCreateFile, opened }: CreateFileModalProps) {
  const isSmallScreen = useMediaQuery(smallScreenQuery, false, readAtOnce);
  return (
    <Modal
      centered
      className={isSmallScreen ? "create-diagram-small" : undefined}
      closeButtonProps={{ "aria-label": t("閉じる") }}
      fullScreen={isSmallScreen}
      opened={opened}
      size={1040}
      title={t("新規作成")}
      onClose={onClose}
    >
      <CreateFileForm
        isSmallScreen={isSmallScreen}
        onCancel={onClose}
        onCreate={(input) => {
          onCreateFile(input);
          onClose();
        }}
      />
    </Modal>
  );
}

function CreateFileForm({
  isSmallScreen,
  onCancel,
  onCreate,
}: {
  readonly isSmallScreen: boolean;
  readonly onCancel: () => void;
  readonly onCreate: (input: FlowchartCreationInput) => void;
}) {
  const [templateId, setTemplateId] = useState(flowchartCreationOptions[0].id);
  const [editedTitle, setEditedTitle] = useState<string>();
  const option = resolveFlowchartCreationOption(templateId);
  const title = editedTitle ?? option.defaultTitle;
  const formRef = useRef<HTMLFormElement>(null);
  useKeyboardHeight(formRef);

  return (
    <form
      ref={formRef}
      className="create-diagram-form"
      onSubmit={(event) => {
        event.preventDefault();
        onCreate({ templateId, title });
      }}
    >
      <Radio.Group aria-label={t("種類")} value={templateId} onChange={setTemplateId}>
        <div className="create-diagram">
          <div className="create-diagram-options">
            {flowchartCreationOptions.map(({ id, sample, template, title: label }) => (
              <Radio.Card
                key={id}
                aria-label={label}
                className="create-diagram-option"
                value={id}
                onDoubleClick={() => {
                  onCreate({ templateId: id, title: editedTitle ?? "" });
                }}
              >
                <CreationSample sample={sample} type={template.type} />
                <span className="create-diagram-option-title">{label}</span>
              </Radio.Card>
            ))}
          </div>
          <div className="create-diagram-preview">
            <CreationSample sample={option.sample} type={option.template.type} />
          </div>
        </div>
      </Radio.Group>
      <Group align="end" gap="xs" mt="md">
        <TextInput
          label={t("タイトル")}
          style={{ flex: isSmallScreen ? "1 1 0" : "1 1 220px" }}
          value={title}
          onChange={(event) => {
            setEditedTitle(event.currentTarget.value);
          }}
        />
        {/* 狭い画面では、タイトルの欄を広く使えるように、右上の「閉じる」だけにする。 */}
        {isSmallScreen ? undefined : (
          <Button variant="default" onClick={onCancel}>
            {t("キャンセル")}
          </Button>
        )}
        <Button type="submit">{t("作成")}</Button>
      </Group>
    </form>
  );
}
