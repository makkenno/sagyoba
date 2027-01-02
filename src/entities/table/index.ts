export {
  addTableColumn,
  duplicateTableColumn,
  moveTableColumn,
  removeTableColumn,
  renameTableColumn,
} from "./model/table-columns";
export { readCopiedCells } from "./model/table-cells";
export { isBooleanColumn, readChecked } from "./model/table-checkbox";
export {
  addTableRow,
  checkTableCell,
  clearTableCells,
  duplicateTableRow,
  moveTableRows,
  pasteTableCells,
  readTable,
  removeTableRows,
  setTableCell,
  toMovedRows,
  type Table,
  type TableColumn,
  type RowPlace,
  type TableEdit,
  type TableRow,
  type TableSource,
} from "./model/table-text";
