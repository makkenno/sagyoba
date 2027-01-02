import { useState } from "react";
import type { TableEdit, TableSource } from "../../../../entities/table";

/** 保存が終わってから、画面に届くまでの余裕。 */
const settleMilliseconds = 1000;

type Draft = {
  readonly source: TableSource;
  /** まだ保存が届いていないときの、画面の前の表。 */
  readonly stale: readonly TableSource[];
};

/**
 * 編集の結果を、保存を待たずに出す。
 * 待つと、次のセルへ移った直後に打った文字が、作り直された欄と一緒に消える。
 */
export function useShownText(saved: TableSource, onEdit: (edit: TableEdit) => Promise<void>) {
  const [draft, setDraft] = useState<Draft>();
  const isWaiting = draft?.stale.some((stale) => isSame(stale, saved)) === true;
  // 保存が届くか、ほかの所で変わったら、ファイルの表に戻す。
  if (draft !== undefined && !isWaiting) setDraft(undefined);

  return {
    edit: (change: TableEdit) => {
      let edited: TableSource | undefined;
      const apply: TableEdit = (source) => {
        const next = change(source);
        edited = next;
        if (!isSame(next, source)) {
          setDraft((current) => ({
            source: next,
            stale: [...(current?.stale ?? []), current?.source ?? saved].filter(
              (stale) => !isSame(stale, next),
            ),
          }));
        }
        return next;
      };
      onEdit(apply).then(
        () => {
          // すぐに元に戻すと、届く表が前の表と同じになり、上の比べ方では終わりが分からない。
          setTimeout(() => {
            setDraft((current) =>
              current !== undefined && edited !== undefined && isSame(current.source, edited)
                ? undefined
                : current,
            );
          }, settleMilliseconds);
        },
        () => {
          setDraft(undefined);
        },
      );
    },
    source: isWaiting ? draft.source : saved,
  };
}

function isSame(left: TableSource, right: TableSource): boolean {
  return left.text === right.text && left.nameColumn === right.nameColumn;
}
