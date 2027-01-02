import { GripHorizontal, GripVertical, Plus } from "lucide-react";
import "./table-pills.css";

type Kind = "column" | "row";

/** 行か列のメニューを開く「⋮⋮」の見た目。ボタンの中に置く。 */
export function Grip({ kind }: { readonly kind: Kind }) {
  const Icon = kind === "row" ? GripVertical : GripHorizontal;
  return (
    <span className="table-pill" data-kind={kind} data-pill="grip">
      <Icon aria-hidden="true" size={12} />
    </span>
  );
}

/** 表の端に出す、行か列を足す「＋」の見た目。ボタンの中に置く。 */
export function PlusBar({ kind }: { readonly kind: Kind }) {
  return (
    <span className="table-pill" data-kind={kind} data-pill="plus">
      <Plus aria-hidden="true" size={12} />
    </span>
  );
}
