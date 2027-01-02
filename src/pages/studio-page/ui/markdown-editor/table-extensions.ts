import type { Extension } from "@codemirror/state";
import { cellRange } from "./cell-range-actions";
import { enterTable } from "./enter-table";
import { pasteTable } from "./paste-table";

/** 表を、表のまま書くための、キーと貼り付けの動き。 */
export const tableExtensions: Extension = [enterTable, cellRange, pasteTable];
