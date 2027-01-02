import { useState } from "react";
import type { TableEdit } from "../../../../entities/table";

/** 保存が終わってから、画面に届くまでの余裕。 */
const settleMilliseconds = 1000;

type Draft = {
  /** まだ保存が届いていないときの、画面の前の文。 */
  readonly stale: readonly string[];
  readonly text: string;
};

/**
 * 編集の結果を、保存を待たずに出す。
 * 待つと、次のセルへ移った直後に打った文字が、作り直された欄と一緒に消える。
 */
export function useShownText(saved: string, onEdit: (edit: TableEdit) => Promise<void>) {
  const [draft, setDraft] = useState<Draft>();
  const isWaiting = draft?.stale.includes(saved) === true;
  // 保存が届くか、ほかの所で変わったら、ファイルの文に戻す。
  if (draft !== undefined && !isWaiting) setDraft(undefined);

  return {
    edit: (change: TableEdit) => {
      let edited: string | undefined;
      const apply: TableEdit = (text) => {
        const next = change(text);
        edited = next;
        if (next !== text) {
          setDraft((current) => ({
            stale: [...(current?.stale ?? []), current?.text ?? saved].filter(
              (stale) => stale !== next,
            ),
            text: next,
          }));
        }
        return next;
      };
      onEdit(apply).then(
        () => {
          // すぐに元に戻すと、届く文が前の文と同じになり、上の比べ方では終わりが分からない。
          setTimeout(() => {
            setDraft((current) => (current?.text === edited ? undefined : current));
          }, settleMilliseconds);
        },
        () => {
          setDraft(undefined);
        },
      );
    },
    text: isWaiting ? draft.text : saved,
  };
}
