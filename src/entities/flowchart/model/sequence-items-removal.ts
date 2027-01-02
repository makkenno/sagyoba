import { byOrder } from "./ordered-items";
import { removeSequenceMessage, removeSequenceParticipant } from "./sequence-diagram";
import { removeSequenceExtension } from "./sequence-diagram-extension";
import type { SequenceDiagram } from "./types";

/** シーケンス図から消すもの1つ。 */
export type SequenceRemovalItem = {
  readonly id: string;
  readonly kind: "fragment" | "message" | "note" | "participant";
};

const minParticipantCount = 2;

/**
 * 選んだものを、まとめて消す。枠は外すだけで、選んでいない中身は残す。
 * 参加者は2人より少なくできないので、足りなくなるときは、選んだうちの左の参加者から残す。
 */
export function removeSequenceItems(
  diagram: SequenceDiagram,
  items: readonly SequenceRemovalItem[],
): SequenceDiagram {
  const withoutItems = items
    .filter((item) => item.kind !== "participant")
    .reduce(
      (current, item) =>
        item.kind === "message"
          ? removeSequenceMessage(current, { messageId: item.id })
          : removeSequenceExtension(current, { extensionId: item.id }),
      diagram,
    );

  return toRemovableParticipantIds(diagram, items).reduce(
    (current, participantId) => removeSequenceParticipant(current, { participantId }),
    withoutItems,
  );
}

/** 選んだもののうち、1つでも消せるか。 */
export function canRemoveSequenceItems(
  diagram: SequenceDiagram,
  items: readonly SequenceRemovalItem[],
): boolean {
  return (
    items.some((item) => item.kind !== "participant") ||
    toRemovableParticipantIds(diagram, items).length > 0
  );
}

function toRemovableParticipantIds(
  diagram: SequenceDiagram,
  items: readonly SequenceRemovalItem[],
): readonly string[] {
  const selectedIds = new Set(
    items.filter((item) => item.kind === "participant").map((item) => item.id),
  );
  const removableCount = Math.max(0, diagram.participants.length - minParticipantCount);

  return diagram.participants
    .toSorted((left, right) => byOrder(right, left))
    .filter((participant) => selectedIds.has(participant.id))
    .slice(0, removableCount)
    .map((participant) => participant.id);
}
