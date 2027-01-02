import { expect, it } from "vite-plus/test";
import { readCopiedCells } from "../../../../entities/table";
import { toCopiedHtml, toCopiedText } from "./copied-cells";

it("copies cells so that they are read back as they were", () => {
  const cells = [
    ["名前", '"引用" と', "a\tb"],
    ['5"', "", "a|b\nc"],
  ];
  expect(toCopiedText(cells)).toBe('名前\t"""引用"" と"\t"a\tb"\n5"\t\t"a|b\nc"');
  expect(readCopiedCells(toCopiedText(cells))).toEqual(cells);
});

it("escapes the marks of HTML", () => {
  expect(toCopiedHtml([["<b>&", "1\n2"]])).toBe(
    "<table><tr><td>&lt;b&gt;&amp;</td><td>1<br>2</td></tr></table>",
  );
});
