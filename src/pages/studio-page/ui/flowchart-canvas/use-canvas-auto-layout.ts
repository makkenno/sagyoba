import { t } from "../../../../shared/lib/i18n";
import { useRef, useState } from "react";
import type { FlowchartDiagram } from "../../../../entities/flowchart";

export function useCanvasAutoLayout(
  onAutoLayout: (() => Promise<FlowchartDiagram | undefined>) | undefined,
  fitView: () => void,
) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const pending = useRef(false);
  const arrange = async () => {
    if (onAutoLayout === undefined || pending.current) return;
    pending.current = true;
    setBusy(true);
    setError("");
    try {
      await onAutoLayout();
      // Wait for React Flow to receive the saved positions before fitting the viewport.
      await new Promise<void>((resolve) => {
        requestAnimationFrame(() => {
          resolve();
        });
      });
      fitView();
    } catch {
      setError(t("自動整列に失敗しました。もう一度お試しください。"));
    }
    pending.current = false;
    setBusy(false);
  };
  return { arrange, busy, error, disabled: onAutoLayout === undefined || busy };
}
