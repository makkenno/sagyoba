import { Select, Stack } from "@mantine/core";
import type { SequenceExtension, SequenceExtensionInput } from "../../../entities/flowchart";
import { t } from "../../../shared/lib/i18n";
import { CommitTextInput } from "./common/commit-text-input";
import { SequenceExtensionContent } from "./sequence-extension-content";
import type { ParticipantOptions } from "./sequence-message-fields";

type SequenceExtensionFieldsProps = {
  readonly diagramId: string;
  readonly extension: SequenceExtension;
  /** 枠のすぐ下に入っているメッセージ。 */
  readonly memberMessageIds: readonly string[];
  readonly messageOptions: readonly { readonly label: string; readonly value: string }[];
  readonly onChangeSequenceExtension: (extensionId: string, input: SequenceExtensionInput) => void;
  readonly participantOptions: ParticipantOptions;
};

/** ノートか枠1つの欄。 */
export function SequenceExtensionFields({
  diagramId,
  extension,
  memberMessageIds,
  messageOptions,
  participantOptions,
  onChangeSequenceExtension,
}: SequenceExtensionFieldsProps) {
  return (
    <>
      <CommitTextInput
        label={t("ラベル")}
        syncKey={`${diagramId}-${extension.id}-label`}
        value={extension.label}
        onCommit={(label) => {
          onChangeSequenceExtension(extension.id, { ...extension, label });
        }}
      />
      <SequenceExtensionParticipants
        extension={extension}
        participantOptions={participantOptions}
        onChangeSequenceExtension={onChangeSequenceExtension}
      />
      <SequenceExtensionContent
        extension={extension}
        memberMessageIds={memberMessageIds}
        messageOptions={messageOptions}
        onChangeSequenceExtension={onChangeSequenceExtension}
      />
    </>
  );
}

function SequenceExtensionParticipants({
  extension,
  participantOptions,
  onChangeSequenceExtension,
}: {
  readonly extension: SequenceExtension;
  readonly onChangeSequenceExtension: (extensionId: string, input: SequenceExtensionInput) => void;
  readonly participantOptions: ParticipantOptions;
}) {
  return (
    <Stack gap="xs">
      <Select
        allowDeselect={false}
        data={participantOptions}
        label={extension.kind === "note" ? t("対象") : t("主な参加者")}
        value={extension.participantId}
        onChange={(participantId) => {
          if (typeof participantId === "string") {
            onChangeSequenceExtension(extension.id, { ...extension, participantId });
          }
        }}
      />
      <Select
        allowDeselect={false}
        data={participantOptions}
        disabled={isSecondParticipantDisabled(extension)}
        label={toSecondParticipantLabel(extension)}
        value={extension.secondParticipantId ?? extension.participantId}
        onChange={(secondParticipantId) => {
          if (typeof secondParticipantId === "string") {
            onChangeSequenceExtension(extension.id, { ...extension, secondParticipantId });
          }
        }}
      />
    </Stack>
  );
}

function isSecondParticipantDisabled(extension: SequenceExtension): boolean {
  if (extension.kind === "activation") {
    return true;
  }

  if (extension.kind !== "note") {
    return false;
  }

  return extension.notePlacement !== "over" && extension.notePlacement !== undefined;
}

function toSecondParticipantLabel(extension: SequenceExtension): string {
  if (extension.kind === "activation") {
    return t("Activation では未使用");
  }

  if (extension.kind === "note") {
    return extension.notePlacement === "over" || extension.notePlacement === undefined
      ? t("またがる相手")
      : t("left/right では未使用");
  }

  return t("相手");
}
