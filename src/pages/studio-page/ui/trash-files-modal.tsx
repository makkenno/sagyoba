import { Alert, Button, Group, Modal, Stack, Text, UnstyledButton } from "@mantine/core";
import { ArrowLeft, Undo2 } from "lucide-react";
import { useState } from "react";
import type { TrashedFile, TrashFileId, TrashFileRequest } from "#shared/trash.ts";
import { t } from "../../../shared/lib/i18n";
import { toCutText } from "../model/comments/file-preview";
import { useTrashFiles, type RestoredFile } from "../model/file-sync/trash-files";
import { toDateTimeLabel } from "../model/updated-at-label";
import "./trash-files.css";

export type TrashFilesProps = {
  readonly onRequestTrashFile: (request: TrashFileRequest) => void;
};

type TrashFilesModalProps = TrashFilesProps & {
  readonly isOpen: boolean;
  readonly onClose: () => void;
};

/** 消したファイルの一覧。選ぶと中身を見て、元に戻せる。 */
export function TrashFilesModal({ isOpen, onClose, onRequestTrashFile }: TrashFilesModalProps) {
  return (
    <Modal
      closeButtonProps={{ "aria-label": t("閉じる") }}
      opened={isOpen}
      size="lg"
      title={t("ごみ箱")}
      onClose={onClose}
    >
      <TrashFiles onRequestTrashFile={onRequestTrashFile} />
    </Modal>
  );
}

function TrashFiles({ onRequestTrashFile }: TrashFilesProps) {
  const { files } = useTrashFiles();
  const [selection, setSelection] = useState<{
    readonly id: TrashFileId;
    readonly isOpen: boolean;
  }>();
  // 元に戻すと一覧からなくなるので、そのまま一覧に戻る。
  const opened = files?.find(({ id }) => selection?.isOpen === true && id === selection.id);
  return (
    <Stack gap="sm">
      <RestoreResult />
      {opened === undefined ? (
        <FileList
          files={files}
          lastId={selection?.id}
          onOpen={(id) => {
            setSelection({ id, isOpen: true });
            onRequestTrashFile({ action: "read", id });
          }}
        />
      ) : (
        <FileContent
          file={opened}
          onBack={() => {
            setSelection({ id: opened.id, isOpen: false });
          }}
          onRestore={() => {
            onRequestTrashFile({ action: "restore", id: opened.id });
          }}
        />
      )}
    </Stack>
  );
}

/** 中身から戻ったとき、長い一覧でも同じ所から続けられるようにする。 */
const focusRow = (row: HTMLButtonElement | null) => {
  row?.focus();
};

function FileList({
  files,
  lastId,
  onOpen,
}: {
  readonly files: readonly TrashedFile[] | undefined;
  /** 最後に中身を見たもの。 */
  readonly lastId: TrashFileId | undefined;
  readonly onOpen: (id: TrashFileId) => void;
}) {
  if (files === undefined) return <Text size="sm">{t("読み込んでいます")}</Text>;
  if (files.length === 0) return <Text size="sm">{t("ごみ箱にファイルはありません。")}</Text>;
  return (
    <>
      <Text size="sm">
        {t("ファイルを選ぶと、中身を見て元に戻せます。コメントも一緒に戻ります。")}
      </Text>
      <ul aria-label={t("削除したファイル")} className="trash-files">
        {files.map((file) => (
          <li key={file.id}>
            <UnstyledButton
              className="trash-file"
              ref={file.id === lastId ? focusRow : undefined}
              onClick={() => {
                onOpen(file.id);
              }}
            >
              <span className="trash-file-name">{file.name}</span>
              <TrashedTime file={file} />
            </UnstyledButton>
          </li>
        ))}
      </ul>
    </>
  );
}

function TrashedTime({ file }: { readonly file: TrashedFile }) {
  return (
    <time className="trash-file-time" dateTime={file.trashedAt}>
      {t("{0} に削除", toDateTimeLabel(file.trashedAt))}
    </time>
  );
}

function FileContent({
  file,
  onBack,
  onRestore,
}: {
  readonly file: TrashedFile;
  readonly onBack: () => void;
  readonly onRestore: () => void;
}) {
  return (
    <>
      <Group justify="space-between">
        <Button leftSection={<ArrowLeft size={16} />} size="xs" variant="default" onClick={onBack}>
          {t("一覧に戻る")}
        </Button>
        <Button leftSection={<Undo2 size={16} />} size="xs" onClick={onRestore}>
          {t("ファイルを元に戻す")}
        </Button>
      </Group>
      <div>
        <Text className="trash-file-name" fw={600}>
          {file.name}
        </Text>
        <TrashedTime file={file} />
      </div>
      <FileText id={file.id} />
    </>
  );
}

/** 図や HTML も、書いてあるままの文で見せる。 */
function FileText({ id }: { readonly id: TrashFileId }) {
  const { shown } = useTrashFiles();
  if (shown?.id !== id) return <Text size="sm">{t("読み込んでいます")}</Text>;
  if (shown.text === undefined) {
    return <Text size="sm">{t("中身を読めませんでした。大きすぎる可能性があります。")}</Text>;
  }
  const { isCut, text } = toCutText(shown.text);
  return (
    <>
      <section aria-label={t("ファイルの中身")}>
        <pre className="trash-file-text">{text}</pre>
      </section>
      {isCut && <Text size="sm">{t("長いので、はじめの部分だけを表示しています。")}</Text>}
    </>
  );
}

function RestoreResult() {
  const { restored } = useTrashFiles();
  return (
    restored !== undefined && (
      <Alert color={restored.name === undefined ? "red" : "green"}>{toResultLabel(restored)}</Alert>
    )
  );
}

function toResultLabel({ file, name }: RestoredFile): string {
  if (name === undefined) return t("「{0}」を元に戻せませんでした。", file.name);
  return name === file.name
    ? t("「{0}」を元に戻しました。一番上のフォルダにあります。", name)
    : t(
        "「{0}」という名前はもう使われているので、「{1}」という名前で元に戻しました。一番上のフォルダにあります。",
        file.name,
        name,
      );
}
