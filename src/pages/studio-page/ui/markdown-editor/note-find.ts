import {
  EditorSelection,
  type EditorState,
  type Extension,
  StateEffect,
  StateField,
  type Transaction,
} from "@codemirror/state";
import { Decoration, EditorView } from "@codemirror/view";
import { findInText, type TextMatch } from "./find-in-text";
import { cellWanted, showFoundInTables } from "./note-find-tables";

type NoteFind = {
  readonly matches: readonly TextMatch[];
  /** 言葉を打つあいだ、ここから後ろで最初に見つかった所へ移る。 */
  readonly origin: number;
  readonly words: string;
};

/** 見つかった数と、今いる所の番号（1から）。どこにもいなければ 0。 */
export type FoundCount = { readonly at: number; readonly count: number };

const wordsChanged = StateEffect.define<{ readonly words?: string }>();

/** ノートの中で探している言葉。探していなければ、なし。 */
const noteFind = StateField.define<NoteFind | undefined>({
  create: () => {},
  update: (value, transaction) => readFind(value, transaction),
});

function readFind(value: NoteFind | undefined, transaction: Transaction): NoteFind | undefined {
  const changed = transaction.effects.findLast((effect) => effect.is(wordsChanged));
  const words = changed === undefined ? value?.words : changed.value.words;
  return words === undefined
    ? undefined
    : {
        matches:
          value?.words === words && !transaction.docChanged
            ? value.matches
            : findInText(transaction.state.sliceDoc(), words),
        origin: readOrigin(value, transaction, changed !== undefined),
        words,
      };
}

/** 打っているあいだは、探し始めた所のまま。選ぶ所が変われば、そこに移す。 */
function readOrigin(value: NoteFind | undefined, transaction: Transaction, isTyping: boolean) {
  if (value !== undefined && (isTyping || transaction.selection === undefined)) {
    return transaction.changes.mapPos(value.origin);
  }
  return transaction.newSelection.main.from;
}

const mark = Decoration.mark({ class: "note-found" });
const currentMark = Decoration.mark({ class: "note-found note-found-current" });

export const findInNote: Extension = [
  noteFind,
  EditorView.decorations.compute([noteFind, "selection"], (state) => {
    const matches = state.field(noteFind)?.matches ?? [];
    const current = findCurrent(state);
    return Decoration.set(
      matches.map((match) => (match === current ? currentMark : mark).range(match.from, match.to)),
    );
  }),
  showFoundInTables((state) => ({
    current: findCurrent(state),
    words: state.field(noteFind)?.words ?? "",
  })),
];

/** 今いる所。見つかった所と、選んでいる所が同じもの。 */
function findCurrent(state: EditorState): TextMatch | undefined {
  const { from, to } = state.selection.main;
  return state.field(noteFind)?.matches.find((match) => match.from === from && match.to === to);
}

/** 探していて、見つけた所にいるか。フォーカスがなくても、そこの元の文を出す。 */
export function isAtFound(state: EditorState): boolean {
  return findCurrent(state) !== undefined;
}

export function readFoundCount(state: EditorState): FoundCount {
  const matches = state.field(noteFind)?.matches ?? [];
  const current = findCurrent(state);
  return {
    at: current === undefined ? 0 : matches.indexOf(current) + 1,
    count: matches.length,
  };
}

/** 言葉を探し、見つかった最初の所へ移る。 */
export function findWords(view: EditorView, words: string): void {
  view.dispatch({ effects: wordsChanged.of({ words }) });
  const found = view.state.field(noteFind);
  if (found === undefined) return;
  const { matches, origin } = found;
  // 言葉も一緒に渡すと、探し始めた所は変わらない。
  const match = matches.find(({ from }) => from >= origin) ?? matches[0];
  showMatch(view, match, [wordsChanged.of({ words })]);
}

/** 次か前の所へ移る。端まで行ったら、反対の端へ移る。 */
export function moveToFound(view: EditorView, isForward: boolean): void {
  const matches = view.state.field(noteFind)?.matches ?? [];
  const { from, to } = view.state.selection.main;
  const next = isForward
    ? (matches.find((match) => match.from >= to) ?? matches[0])
    : (matches.findLast((match) => match.to <= from) ?? matches.at(-1));
  showMatch(view, next);
}

export function stopFinding(view: EditorView): void {
  view.dispatch({ effects: wordsChanged.of({}) });
}

function showMatch(
  view: EditorView,
  match: TextMatch | undefined,
  effects: readonly StateEffect<unknown>[] = [],
) {
  if (match === undefined) return;
  view.dispatch({
    effects: [
      ...effects,
      cellWanted.of(true),
      EditorView.scrollIntoView(EditorSelection.range(match.from, match.to), { y: "center" }),
    ],
    selection: { anchor: match.from, head: match.to },
    userEvent: "select.search",
  });
}
