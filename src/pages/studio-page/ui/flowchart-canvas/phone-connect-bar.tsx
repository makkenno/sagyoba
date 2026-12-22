import { X } from "lucide-react";
import { t } from "../../../../shared/lib/i18n";
import { PhoneBarButton } from "./phone-bar-button";

/** 「つなぐ」を押した後、相手のノードが押されるのを待つあいだの帯。 */
export function PhoneConnectBar({ onCancel }: { readonly onCancel: () => void }) {
  return (
    <div
      aria-label={t("線をつなぐ")}
      className="flow-canvas-toolbar phone-bar phone-selection-bar"
      role="toolbar"
    >
      <output className="phone-connect-guide">{t("つなぐ相手のノードを押してください")}</output>
      <PhoneBarButton icon={<X size={20} />} label={t("やめる")} onClick={onCancel} />
    </div>
  );
}
