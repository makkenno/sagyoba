import { useLayoutEffect, useRef } from "react";

/**
 * 編集のもとにする「最新の図」を1か所で持つ。
 *
 * 保存は非同期なので、画面に描いた図（props）は、直前に出した編集をまだ含んでいないことがある。
 * 描いた図をもとに次の編集を作ると、直前の編集（削除など）が上書きされて消えたものが戻る。
 * そこで、編集を出したらすぐにその結果を最新とし、保存が終わって画面が追いつくまで使い続ける。
 */
export function useLatestDiagram<TDiagram extends { readonly id: string }>(
  selectedStudioFile: TDiagram | undefined,
  saveDiagram: (diagram: TDiagram) => Promise<TDiagram>,
) {
  const latestRef = useRef(selectedStudioFile);
  const renderedRef = useRef(selectedStudioFile);
  const pendingSaveCountRef = useRef(0);

  useLayoutEffect(() => {
    renderedRef.current = selectedStudioFile;
    // 保存中の編集がなければ、画面の図が最新。図を切り替えたときも画面の図に合わせる。
    if (pendingSaveCountRef.current === 0 || latestRef.current?.id !== selectedStudioFile?.id) {
      latestRef.current = selectedStudioFile;
    }
  }, [selectedStudioFile]);

  return {
    read: () => latestRef.current,
    save: (diagram: TDiagram): Promise<TDiagram> => {
      latestRef.current = diagram;
      pendingSaveCountRef.current += 1;

      return saveDiagram(diagram)
        .then((savedDiagram) => {
          // 後から別の編集を出していなければ、保存後の図（更新日時つき）を最新にする。
          if (latestRef.current === diagram) latestRef.current = savedDiagram;
          return savedDiagram;
        })
        .catch((error: unknown) => {
          // 保存に失敗した編集は最新として扱わない。
          latestRef.current = renderedRef.current;
          throw error;
        })
        .finally(() => {
          pendingSaveCountRef.current -= 1;
        });
    },
  };
}
