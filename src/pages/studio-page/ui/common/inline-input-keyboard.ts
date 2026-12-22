export function handleInlineInputKeyDown(event: {
  readonly key: string;
  readonly nativeEvent: { readonly isComposing: boolean };
  readonly currentTarget: Pick<HTMLInputElement, "value" | "defaultValue" | "blur">;
}) {
  if (event.nativeEvent.isComposing) return;
  if (event.key === "Enter") {
    event.currentTarget.blur();
  }

  if (event.key === "Escape") {
    event.currentTarget.value = event.currentTarget.defaultValue;
    event.currentTarget.blur();
  }
}
