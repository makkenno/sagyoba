import { toHintMessage } from "./state-drop";
import type { StateDropHintState } from "./use-state-drop";

const hintOffset = { x: 16, y: 20 };

/** ドラッグ中、離すと複合状態に入るときだけカーソルの近くに出す案内。 */
export function StateDropHintView({ state }: { readonly state: StateDropHintState }) {
  const { hint, pointer } = state;
  return (
    <output
      className="state-drop-hint"
      data-kind={hint.kind}
      style={{ left: pointer.x + hintOffset.x, top: pointer.y + hintOffset.y }}
    >
      {toHintMessage(hint)}
    </output>
  );
}
