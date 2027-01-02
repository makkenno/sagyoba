import { t } from "../../../shared/lib/i18n";
import { Button, Group, Modal, Radio, TextInput } from "@mantine/core";
import { useMediaQuery } from "@mantine/hooks";
import { useRef, useState, type CSSProperties } from "react";
import { toFileKind } from "../../../entities/flowchart";
import {
  explanationOptionId,
  flowchartCreationOptions,
  isAskedToAi,
  pullRequestOptionId,
  resolveFlowchartCreationOption,
  type FlowchartCreationInput,
} from "../model/flowchart-editor/flowchart-creation-options";
import { readPullRequest } from "../model/flowchart-editor/pull-request-url";
import { ExplainField } from "./explain-field";
import { PullRequestField } from "./pull-request-field";
import { useKeyboardHeight } from "./comments/use-keyboard-height";
import { CreationSample } from "./creation-sample";

/** スマホの縦向きと横向き。ダイアログの余白をなくし、画面いっぱいに出す。 */
const smallScreenQuery = "(max-width: 760px), (max-height: 500px)";
const readAtOnce = { getInitialValueInEffect: false };

type CreateFileModalProps = {
  /** つながっていないあいだは、差分や説明ページを AI に頼めない。 */
  readonly isConnected: boolean;
  readonly onClose: () => void;
  readonly onCreateFile: (input: FlowchartCreationInput) => void;
  readonly opened: boolean;
};

/** 「新規作成」の画面。どんな図になるかを、見本を見ながら選べる。 */
export function CreateFileModal({
  isConnected,
  onClose,
  onCreateFile,
  opened,
}: CreateFileModalProps) {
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
        isConnected={isConnected}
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
  isConnected,
  isSmallScreen,
  onCancel,
  onCreate,
}: {
  readonly isConnected: boolean;
  readonly isSmallScreen: boolean;
  readonly onCancel: () => void;
  readonly onCreate: (input: FlowchartCreationInput) => void;
}) {
  const [templateId, setTemplateId] = useState(flowchartCreationOptions[0].id);
  const [editedTitle, setEditedTitle] = useState<string>();
  const option = resolveFlowchartCreationOption(templateId);
  const title = editedTitle ?? option.defaultTitle;
  const request = useAiRequest(templateId, isConnected);
  const formRef = useRef<HTMLFormElement>(null);
  useKeyboardHeight(formRef);
  const fieldStyle = { flex: isSmallScreen ? "1 1 0" : "1 1 220px" };

  return (
    <form
      ref={formRef}
      className="create-diagram-form"
      data-tall-field={templateId === explanationOptionId ? "" : undefined}
      onSubmit={(event) => {
        event.preventDefault();
        if (request.isReady) onCreate({ ...request.input, templateId, title });
      }}
    >
      <Radio.Group aria-label={t("種類")} value={templateId} onChange={setTemplateId}>
        <div className="create-diagram">
          <CreationOptions
            onCreate={(id) => {
              // 先に聞くことがあるものは、押しただけでは作れない。
              if (!isAskedToAi(id)) onCreate({ templateId: id, title: editedTitle ?? "" });
            }}
          />
          <div className="create-diagram-preview">
            <OptionSample option={option} />
          </div>
        </div>
      </Radio.Group>
      <Group align="end" gap="xs" mt="md">
        <AiRequestField
          isConnected={isConnected}
          request={request}
          style={fieldStyle}
          templateId={templateId}
        />
        {!isAskedToAi(templateId) && (
          <TextInput
            label={t("タイトル")}
            style={fieldStyle}
            value={title}
            onChange={(event) => {
              setEditedTitle(event.currentTarget.value);
            }}
          />
        )}
        {/* 狭い画面では、タイトルの欄を広く使えるように、右上の「閉じる」だけにする。 */}
        {isSmallScreen ? undefined : (
          <Button variant="default" onClick={onCancel}>
            {t("キャンセル")}
          </Button>
        )}
        <Button disabled={!request.isReady} type="submit">
          {t("作成")}
        </Button>
      </Group>
    </form>
  );
}

/** AI に頼んで作るもののために、先に聞くこと。種類を選び直しても、書いたものは残す。 */
function useAiRequest(templateId: string, isConnected: boolean) {
  const [url, setUrl] = useState("");
  const [explanationText, setExplanationText] = useState("");
  const pullRequest = templateId === pullRequestOptionId ? readPullRequest(url) : undefined;
  const explanation =
    templateId === explanationOptionId && explanationText.trim() !== ""
      ? explanationText
      : undefined;
  const isAnswered = pullRequest !== undefined || explanation !== undefined;
  return {
    explanationText,
    input: { explanation, pullRequest },
    isReady: !isAskedToAi(templateId) || (isConnected && isAnswered),
    setExplanationText,
    setUrl,
    url,
  };
}

function AiRequestField({
  isConnected,
  request,
  style,
  templateId,
}: {
  readonly isConnected: boolean;
  readonly request: ReturnType<typeof useAiRequest>;
  readonly style: CSSProperties;
  readonly templateId: string;
}) {
  if (templateId === pullRequestOptionId) {
    return (
      <PullRequestField
        isConnected={isConnected}
        style={style}
        url={request.url}
        onChange={request.setUrl}
      />
    );
  }
  return (
    templateId === explanationOptionId && (
      <ExplainField
        isConnected={isConnected}
        style={style}
        text={request.explanationText}
        onChange={request.setExplanationText}
      />
    )
  );
}

/** 見本の付いた、種類の一覧。ダブルクリックすると、すぐに作る。 */
function CreationOptions({ onCreate }: { readonly onCreate: (id: string) => void }) {
  return (
    <div className="create-diagram-options">
      {flowchartCreationOptions.map((option) => (
        <Radio.Card
          key={option.id}
          aria-label={option.title}
          className="create-diagram-option"
          value={option.id}
          onDoubleClick={() => {
            onCreate(option.id);
          }}
        >
          <OptionSample option={option} />
          <span className="create-diagram-option-title">{option.title}</span>
        </Radio.Card>
      ))}
    </div>
  );
}

function OptionSample({
  option: { sample, sampleKind, template },
}: {
  readonly option: ReturnType<typeof resolveFlowchartCreationOption>;
}) {
  return <CreationSample sample={sample} kind={sampleKind ?? toFileKind(template)} />;
}
