import { Combobox, Textarea, useCombobox } from "@mantine/core";
import { useRef, useState, type KeyboardEvent } from "react";
import { isPhone } from "../comments/is-phone";
import { readCopiedTable } from "./copied-table";

/** 決めた後に、フォーカスを移す向き。 */
export type NextCell = "down" | "left" | "right" | "stay";

type CellInputProps = {
  /** その列ですでに使った値。 */
  readonly candidates: readonly string[];
  readonly label: string;
  readonly onCancel: () => void;
  readonly onCommit: (text: string, next: NextCell | undefined) => void;
  readonly onPasteCells: (cells: readonly (readonly string[])[]) => void;
  readonly text: string;
};

/** セルの入力欄。Enter、Tab、外を押すと決まり、Escape でやめる。Shift+Enter で改行する。 */
export function CellInput({
  candidates,
  label,
  onCancel,
  onCommit,
  onPasteCells,
  text,
}: CellInputProps) {
  const [draft, setDraft] = useState(text);
  const isClosedRef = useRef(false);
  const combobox = useCombobox({ defaultOpened: true });
  // 開いてすぐは、今の値を別の値に変えられるよう、すべて出す。
  const options = candidates.filter((value) => draft === text || value.includes(draft));
  const close = (finish: () => void) => {
    if (isClosedRef.current) return;
    isClosedRef.current = true;
    finish();
  };
  const commit = (value: string, next?: NextCell) => {
    close(() => {
      onCommit(value, next);
    });
  };
  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    // 変換を確定する Enter や、やめる Escape では閉じない。
    if (event.nativeEvent.isComposing) return;
    const isChoosing = combobox.dropdownOpened && combobox.getSelectedOptionIndex() !== -1;
    if (event.key === "Enter" && isChoosing) return;
    const next = toNextCell(event);
    if (next === undefined && event.key !== "Escape") return;
    event.preventDefault();
    event.stopPropagation();
    if (next === undefined) close(onCancel);
    else commit(draft, next);
  };
  return (
    <Combobox
      store={combobox}
      onOptionSubmit={(value) => {
        commit(value, "stay");
      }}
    >
      <Combobox.Target withKeyboardNavigation={options.length > 0}>
        <Textarea
          ref={focusWhenShown}
          autosize
          aria-label={label}
          className="table-cell-input"
          minRows={1}
          value={draft}
          variant="unstyled"
          onBlur={() => {
            commit(draft);
          }}
          onChange={(event) => {
            setDraft(event.currentTarget.value);
            combobox.openDropdown();
            combobox.resetSelectedOption();
          }}
          onKeyDown={onKeyDown}
          onPaste={(event) => {
            const cells = readCopiedTable(event.clipboardData);
            if (cells === undefined) return;
            event.preventDefault();
            close(() => {
              onPasteCells(cells);
            });
          }}
        />
      </Combobox.Target>
      <Candidates values={options} />
    </Combobox>
  );
}

function Candidates({ values }: { readonly values: readonly string[] }) {
  return (
    <Combobox.Dropdown hidden={values.length === 0}>
      <Combobox.Options className="table-candidates">
        {values.map((value) => (
          <Combobox.Option key={value} value={value}>
            {value}
          </Combobox.Option>
        ))}
      </Combobox.Options>
    </Combobox.Dropdown>
  );
}

function toNextCell({ key, shiftKey }: KeyboardEvent): NextCell | undefined {
  if (key === "Tab") return shiftKey ? "left" : "right";
  // スマホのキーボードには Shift+Enter がないので、Enter は改行にし、外を押して決める。
  return key === "Enter" && !shiftKey && !isPhone() ? "down" : undefined;
}

function focusWhenShown(input: HTMLTextAreaElement | null): void {
  input?.focus();
  input?.setSelectionRange(input.value.length, input.value.length);
}
