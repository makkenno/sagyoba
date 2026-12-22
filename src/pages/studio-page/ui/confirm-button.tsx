import { Button, Text } from "@mantine/core";
import { useState } from "react";
import { t } from "../../../shared/lib/i18n";

type ConfirmButtonProps = {
  readonly accessibleLabel: string;
  readonly label: string;
  readonly onConfirm: () => void;
  /** 先に確かめる文。なければ、押したらすぐに行う。 */
  readonly question: string | undefined;
};

/** 失うものがあるときだけ、もう一度確かめるボタン。 */
export function ConfirmButton({ accessibleLabel, label, onConfirm, question }: ConfirmButtonProps) {
  // 読んでいるあいだに事情が変わっても、出した文は変えない。
  const [asked, setAsked] = useState<string>();
  if (asked === undefined) {
    return (
      <Button
        aria-label={accessibleLabel}
        size="compact-xs"
        variant="default"
        onClick={() => {
          if (question === undefined) onConfirm();
          else setAsked(question);
        }}
      >
        {label}
      </Button>
    );
  }
  return (
    <div className="confirm">
      <Text role="alert" size="sm">
        {asked}
      </Text>
      <div className="ai-status-kinds">
        <Button
          aria-label={accessibleLabel}
          color="red"
          size="compact-sm"
          onClick={() => {
            setAsked(undefined);
            onConfirm();
          }}
        >
          {label}
        </Button>
        <Button
          size="compact-sm"
          variant="default"
          onClick={() => {
            setAsked(undefined);
          }}
        >
          {t("やめる")}
        </Button>
      </div>
    </div>
  );
}
