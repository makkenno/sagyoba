/**
 * 型の規則（1〜3）に共通の訪問。ファイルの型の候補を集め、`Program:exit` で欄の一覧にして渡す。
 */
import type { ESTree } from "@oxlint/plugins";

import { indexFile } from "./file-index.ts";
import type { FileIndex } from "./file-index.ts";
import { isZodObjectCall, shapesOf } from "./shapes.ts";
import type { Candidate, Shape } from "./shapes.ts";

export const shapeVisitors = (onShapes: (shapes: readonly Shape[]) => void) => {
  const candidates: Candidate[] = [];
  const calls: ESTree.CallExpression[] = [];
  let index: FileIndex = { types: new Map(), values: new Map() };
  return {
    CallExpression: (node: ESTree.CallExpression) => {
      calls.push(node);
    },
    Program: (node: ESTree.Program) => {
      index = indexFile(node);
    },
    "Program:exit"() {
      candidates.push(...calls.filter((call) => isZodObjectCall(call, index)));
      onShapes(shapesOf(candidates, index));
    },
    TSInterfaceBody: (node: ESTree.TSInterfaceBody) => {
      candidates.push(node);
    },
    TSTypeLiteral: (node: ESTree.TSTypeLiteral) => {
      candidates.push(node);
    },
  };
};
