import type { CSSProperties, ReactNode } from "react";
import { t } from "../../../../shared/lib/i18n";
import { PlusBar } from "../table-controls/table-pills";

/** 最後の行の下に置く「＋」。長い表でも押せるように、表の下端に残す。 */
export function AddRowBar({ onAdd }: { readonly onAdd: () => void }) {
  return (
    <div className="table-add-row">
      <button aria-label={t("行を追加")} title={t("行を追加")} type="button" onClick={onAdd}>
        <PlusBar kind="row" />
      </button>
    </div>
  );
}

type TableFrameProps = {
  readonly children: ReactNode;
  readonly onAddColumn: () => void;
  /** 列ごとの幅。 */
  readonly widths: readonly string[];
};

/** 表を囲み、最後の列の右に「＋」を置く。 */
export function TableFrame({ children, onAddColumn, widths }: TableFrameProps) {
  return (
    <div className="table-frame" style={toColumnStyle(widths)}>
      {children}
      <button
        aria-label={t("列を追加")}
        className="table-add-column"
        title={t("列を追加")}
        type="button"
        onClick={() => {
          onAddColumn();
        }}
      >
        <PlusBar kind="column" />
      </button>
    </div>
  );
}

function toColumnStyle(
  widths: readonly string[],
): CSSProperties & { readonly "--table-columns": string; readonly "--table-width": string } {
  return { "--table-columns": widths.join(" "), "--table-width": `calc(${widths.join(" + ")})` };
}
