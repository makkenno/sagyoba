/**
 * `typed-values/unreachable-error`：`throw new Error("unreachable")`（メッセージに unreachable を含む Error）を投げている。
 *
 * 型が知らない不変条件を実行時に確かめている印で、状態を判別共用体にすれば消せることが多い。
 * 対象は domain・application・shared（テストを除く）。
 * 例外の一覧はない。
 */
import { defineRule } from "@oxlint/plugins";
import type { ESTree } from "@oxlint/plugins";

import { pathMatches } from "../syntax.ts";
import { useSiteScope } from "./file-index.ts";

const isUnreachableError = (node: ESTree.Node | null): boolean => {
  if (
    node?.type !== "NewExpression" ||
    node.callee.type !== "Identifier" ||
    node.callee.name !== "Error"
  ) {
    return false;
  }
  const [message] = node.arguments;
  return (
    message?.type === "Literal" &&
    typeof message.value === "string" &&
    /unreachable/iu.test(message.value)
  );
};

export const unreachableErrorRule = defineRule({
  create(context) {
    if (!pathMatches(context.filename, useSiteScope)) {
      return {};
    }
    return {
      ThrowStatement: (node: ESTree.ThrowStatement) => {
        if (isUnreachableError(node.argument)) {
          context.report({ messageId: "unreachable", node });
        }
      },
    };
  },
  meta: {
    docs: {
      description: '型が知らない不変条件を `throw new Error("unreachable")` で確かめない。',
    },
    messages: {
      unreachable:
        '`throw new Error("unreachable")` があります。型が知らない不変条件を実行時に確かめています。状態を型で表してください。例外は作れません。',
    },
    schema: [],
    type: "problem",
  },
});
