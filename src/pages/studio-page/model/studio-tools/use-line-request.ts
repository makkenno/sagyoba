import { useState } from "react";

/** 検索の結果から見せる行（1から）。同じ行をもう一度押したときも動くよう、押すたびに新しく作る。 */
export type RequestedLine = {
  readonly diagramId: string;
  readonly lineNumber: number;
  /** 探した言葉。長い行の中でも、言葉のある所を見せるために使う。 */
  readonly words: readonly string[];
};

/** これから見せる行。まだ出ていないファイルの分も、先に決めておける。別のファイルに替わったら残さない。 */
export function useLineRequest(diagramId: string | undefined, onRequest: () => void) {
  const [shownId, setShownId] = useState(diagramId);
  const [line, setLine] = useState<RequestedLine>();
  if (shownId !== diagramId) {
    setShownId(diagramId);
    if (line?.diagramId === shownId) setLine(undefined);
  }
  return {
    clear: () => {
      setLine(undefined);
    },
    request: (requested: RequestedLine) => {
      onRequest();
      setLine(requested);
    },
    /** 今出ているファイルの、見せる行。 */
    requested: line?.diagramId === diagramId ? line : undefined,
  };
}
