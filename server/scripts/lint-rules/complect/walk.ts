/**
 * 構文木の節を深さ優先でたどる。`parent` は戻らない。
 */
import type { ESTree } from "@oxlint/plugins";

const isNode = (value: unknown): value is ESTree.Node =>
  typeof value === "object" && value !== null && "type" in value && typeof value.type === "string";

const children = (node: ESTree.Node): readonly ESTree.Node[] => {
  const found: ESTree.Node[] = [];
  for (const [key, value] of Object.entries(node)) {
    if (key === "parent") {
      continue;
    }
    if (Array.isArray(value)) {
      found.push(...value.filter(isNode));
    } else if (isNode(value)) {
      found.push(value);
    }
  }
  return found;
};

export const walk = (node: ESTree.Node, visit: (node: ESTree.Node) => void): void => {
  visit(node);
  for (const child of children(node)) {
    walk(child, visit);
  }
};
