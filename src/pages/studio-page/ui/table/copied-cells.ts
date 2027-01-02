type CopiedCells = readonly (readonly string[])[];

/** 表計算ソフトに貼り付けられる、タブで区切った文。読み違えるセルだけを、引用符で囲む。 */
export function toCopiedText(cells: CopiedCells): string {
  return cells.map((row) => row.map((text) => quoteCell(text)).join("\t")).join("\n");
}

function quoteCell(text: string): string {
  return /^"|[\t\n]/u.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

const entities: Readonly<Record<string, string>> = { "&": "&amp;", "<": "&lt;", ">": "&gt;" };

/** 文書のアプリに、表のまま貼り付けるための HTML。 */
export function toCopiedHtml(cells: CopiedCells): string {
  const rows = cells.map(
    (row) => `<tr>${row.map((text) => `<td>${escapeHtml(text)}</td>`).join("")}</tr>`,
  );
  return `<table>${rows.join("")}</table>`;
}

function escapeHtml(text: string): string {
  return text.replaceAll(/[&<>]/gu, (mark) => entities[mark] ?? mark).replaceAll("\n", "<br>");
}
