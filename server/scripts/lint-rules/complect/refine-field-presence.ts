/**
 * `typed-values/refine-field-presence`：`.refine(fn)`・`.superRefine(fn)` で、欄どうしの有無や値の関係を守っている。
 *
 * fn が引数の欄を2つ以上読み、かつ `=== undefined`・`!== null` のような有無の比較か、
 * リテラル（文字列・数・boolean・null）との等値比較を使うものを報告する。
 * 大小比較（`<`・`>=`）だけで書いたもの、欄を1つしか読まないものは対象外。対象は domain と shared（テストを除く）。
 * 例外の一覧はない。
 */
import { defineRule } from "@oxlint/plugins";
import type { ESTree } from "@oxlint/plugins";

import { pathMatches } from "../syntax.ts";
import { typeScope } from "./file-index.ts";
import { methodCall } from "./shapes.ts";
import { walk } from "./walk.ts";

const equality = new Set(["==", "===", "!=", "!=="]);

/** `undefined`・`null`・リテラルか。 */
const isPresenceOrLiteral = (node: ESTree.Node): boolean =>
  (node.type === "Identifier" && node.name === "undefined") ||
  (node.type === "Literal" &&
    (node.value === null ||
      typeof node.value === "string" ||
      typeof node.value === "number" ||
      typeof node.value === "boolean"));

const isFunction = (node: ESTree.Node): node is ESTree.ArrowFunctionExpression | ESTree.Function =>
  node.type === "ArrowFunctionExpression" || node.type === "FunctionExpression";

/** 引数の名前と、引数の分割代入で取り出した欄。 */
const parameterOf = (
  fn: ESTree.ArrowFunctionExpression | ESTree.Function,
): Readonly<{ fields: readonly string[]; name: string | null }> => {
  const [first] = fn.params;
  if (first?.type === "Identifier") {
    return { fields: [], name: first.name };
  }
  if (first?.type === "ObjectPattern") {
    const fields = first.properties.flatMap((property) =>
      property.type === "Property" && property.key.type === "Identifier" ? [property.key.name] : [],
    );
    return { fields, name: null };
  }
  return { fields: [], name: null };
};

/** `name.x` の x。 */
const memberOf = (node: ESTree.Node, name: string): string | null =>
  node.type === "MemberExpression" &&
  !node.computed &&
  node.object.type === "Identifier" &&
  node.object.name === name &&
  node.property.type === "Identifier"
    ? node.property.name
    : null;

/** `const { a, b } = name` の a と b。 */
const destructuredFrom = (node: ESTree.Node, name: string): readonly string[] => {
  if (
    node.type !== "VariableDeclarator" ||
    node.id.type !== "ObjectPattern" ||
    node.init?.type !== "Identifier" ||
    node.init.name !== name
  ) {
    return [];
  }
  return node.id.properties.flatMap((property) =>
    property.type === "Property" && property.key.type === "Identifier" ? [property.key.name] : [],
  );
};

/** fn の中で読んだ、引数の欄の名前。 */
const readFields = (
  fn: ESTree.ArrowFunctionExpression | ESTree.Function,
  name: string | null,
): ReadonlySet<string> => {
  const fields = new Set<string>();
  if (name === null) {
    return fields;
  }
  walk(fn.body ?? fn, (node) => {
    const member = memberOf(node, name);
    if (member !== null) {
      fields.add(member);
    }
    for (const field of destructuredFrom(node, name)) {
      fields.add(field);
    }
  });
  return fields;
};

const comparesPresence = (fn: ESTree.ArrowFunctionExpression | ESTree.Function): boolean => {
  let found = false;
  walk(fn.body ?? fn, (node) => {
    if (
      node.type === "BinaryExpression" &&
      equality.has(node.operator) &&
      (isPresenceOrLiteral(node.left) || isPresenceOrLiteral(node.right))
    ) {
      found = true;
    }
  });
  return found;
};

export const refineFieldPresenceRule = defineRule({
  create(context) {
    if (!pathMatches(context.filename, typeScope)) {
      return {};
    }
    return {
      CallExpression: (node: ESTree.CallExpression) => {
        const method = methodCall(node)?.method;
        if (method !== "refine" && method !== "superRefine") {
          return;
        }
        const [first] = node.arguments;
        if (first === undefined || !isFunction(first)) {
          return;
        }
        const parameter = parameterOf(first);
        const fields = new Set([...parameter.fields, ...readFields(first, parameter.name)]);
        if (fields.size < 2 || !comparesPresence(first)) {
          return;
        }
        context.report({
          data: {
            fields: [...fields].map((field) => `\`${field}\``).join("、"),
            method,
          },
          messageId: "refine",
          node: node.callee,
        });
      },
    };
  },
  meta: {
    docs: {
      description: "欄どうしの有無や値の関係を `.refine` で守らず、判別共用体で表す。",
    },
    messages: {
      refine:
        "`.{{method}}` が欄（{{fields}}）の有無や値の組み合わせを調べています。この関係は型に現れません。判別共用体で表してください。例外は作れません。",
    },
    schema: [],
    type: "problem",
  },
});
