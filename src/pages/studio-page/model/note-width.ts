import { createStoredSet } from "./stored-set";

/** ノートの文の幅。full は、左右の余白をなくして画面いっぱいに広げる。 */
export type NoteWidth = "full" | "normal";

const choices = createStoredSet("sagyoba.note-width", 1);

export function useNoteWidth(): NoteWidth {
  return choices.use().has("full") ? "full" : "normal";
}

export function setNoteWidth(width: NoteWidth): void {
  choices.write(new Set(width === "full" ? [width] : []));
}
