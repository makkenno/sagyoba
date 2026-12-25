import { useState } from "react";
import { AnswerKeySchema, type AnswerKey } from "#shared/values.ts";
import type { HtmlAnswers } from "../html-document/use-html-answers";

/** 色を付ける列。TSV には書けないので、HTML の中で選んだものと同じ所に、列の名前で残す。 */
export function useColumnTints({ fileName, store }: HtmlAnswers) {
  const [changed, setChanged] = useState<ReadonlyMap<AnswerKey, boolean>>(new Map());
  const saved = fileName === undefined ? {} : store.read(fileName);
  const setTinted = (columnName: string, isTinted: boolean) => {
    const key = toKey(columnName);
    setChanged((current) => new Map(current).set(key, isTinted));
    if (fileName !== undefined) store.write({ answers: { [key]: isTinted }, name: fileName });
  };
  const isTinted = (columnName: string) => {
    const key = toKey(columnName);
    return changed.get(key) ?? saved[key] === true;
  };
  return { isTinted, setTinted };
}

function toKey(columnName: string): AnswerKey {
  return AnswerKeySchema.parse(`tint:${columnName}`.slice(0, 500));
}
