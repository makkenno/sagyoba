import { TextInput } from "@mantine/core";
import type { ComponentProps } from "react";
import { useState } from "react";

type CommitTextInputProps = Omit<
  ComponentProps<typeof TextInput>,
  | "defaultValue"
  | "onBlur"
  | "onChange"
  | "onCompositionEnd"
  | "onCompositionStart"
  | "onKeyDown"
  | "value"
> & {
  readonly syncKey: string;
  readonly value: string;
  readonly onCommit: (value: string) => void;
};

type DraftState = {
  readonly isComposing: boolean;
  readonly isFocused: boolean;
  readonly syncKey: string;
  readonly value: string;
};

export function CommitTextInput({ onCommit, syncKey, value, ...props }: CommitTextInputProps) {
  const [draftState, setDraftState] = useState<DraftState>({
    isComposing: false,
    isFocused: false,
    syncKey,
    value,
  });
  const currentDraftState =
    draftState.syncKey === syncKey
      ? draftState
      : { isComposing: false, isFocused: false, syncKey, value };
  const draftValue = currentDraftState.isFocused ? currentDraftState.value : value;

  const commitDraftValue = (nextValue: string) => {
    if (nextValue !== value) {
      onCommit(nextValue);
    }
  };

  return (
    <TextInput
      {...props}
      value={draftValue}
      onBlur={() => {
        setDraftState({ ...currentDraftState, isFocused: false });
        commitDraftValue(draftValue);
      }}
      onChange={(event) => {
        setDraftState({
          ...currentDraftState,
          syncKey,
          value: event.target.value,
        });
      }}
      onCompositionStart={() => {
        setDraftState({ ...currentDraftState, isComposing: true });
      }}
      onCompositionEnd={(event) => {
        setDraftState({
          ...currentDraftState,
          isComposing: false,
          syncKey,
          value: event.currentTarget.value,
        });
        commitDraftValue(event.currentTarget.value);
      }}
      onFocus={() => {
        setDraftState({
          isComposing: false,
          isFocused: true,
          syncKey,
          value,
        });
      }}
      onKeyDown={(event) => {
        if (event.key === "Enter" && !currentDraftState.isComposing) {
          event.currentTarget.blur();
        }
      }}
    />
  );
}
