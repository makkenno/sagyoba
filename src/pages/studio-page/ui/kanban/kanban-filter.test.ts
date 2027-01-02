import { expect, it } from "vite-plus/test";
import { readKanban } from "../../../../entities/kanban";
import { findNextCardId, toShownColumns } from "./kanban-filter";

const columns = readKanban(
  "## 未着手\n\n- [ ] 検索 API\n  速くする\n- [ ] 画面\n- 公開\n\n## 完了\n\n- [x] 検索\n",
);
const readShown = (query: string) =>
  toShownColumns(columns, query).map(({ shownCards }) => shownCards.map(({ title }) => title));

it("shows every card without words", () => {
  expect(readShown(" 　")).toEqual([["検索 API", "画面", "公開"], ["検索"]]);
});

it("finds the cards that have all the words in the title or the note", () => {
  expect(readShown("検索")).toEqual([["検索 API"], ["検索"]]);
  expect(readShown("api　速く")).toEqual([["検索 API"], []]);
  expect(readShown("ない言葉")).toEqual([[], []]);
});

it("keeps the hidden cards in the column", () => {
  expect(toShownColumns(columns, "ない言葉")[0].cards).toHaveLength(3);
});

it("finds the card below, also when it is hidden", () => {
  const [{ cards }] = columns;
  expect(findNextCardId(cards, "検索 API#0")).toBe("画面#0");
  expect(findNextCardId(cards, "公開#0")).toBeUndefined();
  expect(findNextCardId(cards, "ない#0")).toBeUndefined();
});
