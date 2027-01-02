import { t } from "../../../../shared/lib/i18n";
import "./html-sample.css";

/** 「新規作成」に出す、AI が作る説明ページの見本。 */
export function HtmlSample() {
  return (
    <div aria-hidden="true" className="html-sample">
      <strong>{t("注文の流れ")}</strong>
      <p>{t("在庫があるかどうかで、発送までの道が分かれます。")}</p>
      <svg viewBox="0 0 320 120">
        <g className="html-sample-line">
          <path d="M92 60H119M181 45 231 30M181 75 231 90M270 72V48" />
          <path d="m114 56 5 4-5 4M226 29l6 1-3 5M229 85l3 5-6 1M266 53l4-5 4 5" />
        </g>
        <g className="html-sample-box">
          <rect height="36" rx="6" width="80" x="12" y="42" />
          <rect height="36" rx="6" width="76" x="232" y="12" />
          <rect height="36" rx="6" width="76" x="232" y="72" />
        </g>
        <path className="html-sample-mark" d="M160 28 200 60 160 92 120 60Z" />
        <text x="52" y="64">
          {t("注文")}
        </text>
        <text x="160" y="64">
          {t("在庫は？")}
        </text>
        <text x="270" y="34">
          {t("発送")}
        </text>
        <text x="270" y="94">
          {t("取り寄せ")}
        </text>
      </svg>
      <p className="html-sample-note">{t("取り寄せには3日かかります。")}</p>
    </div>
  );
}
