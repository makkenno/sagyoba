import { Text, UnstyledButton } from "@mantine/core";
import type { CommentId, SyncedFileName } from "#shared/values.ts";
import { t } from "../../../../shared/lib/i18n";
import type { Passage } from "../../model/file-search/passages";
import type { FoundFile } from "../../model/file-search/search-files";
import { toSnippet } from "../../model/file-search/snippet";
import { toFileName } from "../../model/file-sync/file-identity";
import type { RequestedLine } from "../../model/studio-tools/use-line-request";
import { toPlaceLabel } from "../comments/place-label";

export type FoundPassageActions = {
  readonly onOpenLine: (line: RequestedLine) => void;
  readonly onOpenThread: (place: {
    readonly fileName: SyncedFileName;
    readonly threadId: CommentId;
  }) => void;
};

type FoundPassagesProps = FoundPassageActions & {
  readonly found: FoundFile;
  readonly words: readonly string[];
};

/** ファイルの行の下に出す、探した言葉のある所。押すと、ファイルのその行か、会話を開く。 */
export function FoundPassages({
  found: { file, hiddenCount, passages },
  onOpenLine,
  onOpenThread,
  words,
}: FoundPassagesProps) {
  const fileName = toFileName(file.id);
  const open = (passage: Passage) => {
    if (passage.kind === "text") {
      onOpenLine({ diagramId: file.id, lineNumber: passage.lineNumber, words });
    } else if (fileName !== undefined) onOpenThread({ fileName, threadId: passage.threadId });
  };
  return (
    passages.length > 0 && (
      <ul className="found-passages" aria-label={t("「{0}」の検索結果", file.title)}>
        {passages.map((passage, index) => (
          // 同じコメントの別の行もあるので、順番で見分ける。
          // oxlint-disable-next-line react/no-array-index-key
          <li key={index}>
            <UnstyledButton
              className="found-passage"
              onClick={() => {
                open(passage);
              }}
            >
              <small>{toPlaceLabel(passage)}</small>
              <span className="found-passage-text">
                {toSnippet(passage, words).map(({ isMatch, start, text }) =>
                  isMatch ? <mark key={start}>{text}</mark> : text,
                )}
              </span>
            </UnstyledButton>
          </li>
        ))}
        {hiddenCount > 0 && (
          <Text c="dimmed" className="found-passages-more" component="li" size="xs">
            {t("ほか{0}件", hiddenCount)}
          </Text>
        )}
      </ul>
    )
  );
}
