import { t } from "../../../shared/lib/i18n";
import type { SequenceDiagram } from "./sequence-diagram-types";

export const sequenceDiagramTemplate: SequenceDiagram = {
  id: "sequence-diagram-template",
  title: t("シーケンス図"),
  type: "sequence",
  participants: [
    { id: "participant_1", label: t("利用者"), order: 1 },
    { id: "participant_2", label: t("システム"), order: 2 },
  ],
  messages: [
    {
      id: "message_1",
      fromParticipantId: "participant_1",
      label: t("リクエスト"),
      order: 1,
      toParticipantId: "participant_2",
      type: "sync",
    },
    {
      id: "message_2",
      fromParticipantId: "participant_2",
      label: t("レスポンス"),
      order: 2,
      toParticipantId: "participant_1",
      type: "reply",
    },
  ],
  createdAt: "2026-07-05T00:00:00.000Z",
  updatedAt: "2026-07-05T00:00:00.000Z",
};

export function createSequenceDiagramFromTemplate(
  template: SequenceDiagram,
  input: { readonly id: string; readonly title: string; readonly now: string },
): SequenceDiagram {
  return {
    ...template,
    id: input.id,
    title: input.title,
    participants: template.participants.map((participant) => ({ ...participant })),
    messages: template.messages.map((message) => ({ ...message })),
    extensions: template.extensions?.map((extension) => ({ ...extension })),
    createdAt: input.now,
    updatedAt: input.now,
  };
}
