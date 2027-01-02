import type { KanbanCard, KanbanColumn } from "../../../../entities/kanban";
import { toComparable, toSearchWords } from "../../model/file-search/comparable-text";

/** 画面に出す列。cards には、絞り込みで隠したカードも入っている。 */
export type ShownColumn = KanbanColumn & { readonly shownCards: readonly KanbanCard[] };

/** 名前かメモに、空白で区切った言葉をすべて含むカードだけを出す。列は隠さない。 */
export function toShownColumns(
  columns: readonly KanbanColumn[],
  query: string,
): readonly ShownColumn[] {
  return columns.map((column) => ({
    ...column,
    shownCards: column.cards.filter(({ note, title }) => matchesQuery(`${title}\n${note}`, query)),
  }));
}

export function matchesQuery(cardText: string, query: string): boolean {
  const text = toComparable(cardText);
  return toSearchWords(query).every((word) => text.includes(word));
}

/** そのカードのすぐ下に入れるときの、次のカード。隠れたカードも数える。列の終わりなら undefined。 */
export function findNextCardId(
  cards: readonly KanbanCard[],
  cardId: string | undefined,
): string | undefined {
  const index = cards.findIndex(({ id }) => id === cardId);
  return index === -1 ? undefined : cards.at(index + 1)?.id;
}
