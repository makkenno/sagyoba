/**
 * 1つのファイルの最上位の宣言（`const`・`type`・`interface`）を名前で引けるようにする。
 * 型情報は使わず、同じファイルの中だけを見る。import した名前は解決しない。
 */
import type { ESTree } from "@oxlint/plugins";

export type FileIndex = Readonly<{
  /** 最上位の `const X = ...` の初期値。 */
  values: ReadonlyMap<string, ESTree.Expression>;
  /** 最上位の `type X = ...` の型と、`interface X { ... }` の本体。 */
  types: ReadonlyMap<string, ESTree.TSType | ESTree.TSInterfaceBody>;
}>;

type Statement = ESTree.Program["body"][number];

const declarationOf = (statement: Statement): ESTree.Node | null => {
  if (statement.type === "ExportNamedDeclaration") {
    return statement.declaration ?? null;
  }
  return statement;
};

const addValues = (node: ESTree.VariableDeclaration, values: Map<string, ESTree.Expression>) => {
  for (const declarator of node.declarations) {
    if (declarator.id.type === "Identifier" && declarator.init !== null) {
      values.set(declarator.id.name, declarator.init);
    }
  }
};

export const indexFile = (program: ESTree.Program): FileIndex => {
  const values = new Map<string, ESTree.Expression>();
  const types = new Map<string, ESTree.TSType | ESTree.TSInterfaceBody>();
  for (const statement of program.body) {
    const node = declarationOf(statement);
    if (node?.type === "VariableDeclaration") {
      addValues(node, values);
    }
    if (node?.type === "TSTypeAliasDeclaration") {
      types.set(node.id.name, node.typeAnnotation);
    }
    if (node?.type === "TSInterfaceDeclaration") {
      types.set(node.id.name, node.body);
    }
  }
  return { types, values };
};

/** 型の規則（1〜4）を調べるファイル。domain と shared。テストは除く。 */
export const typeScope = /\/server\/src\/(?:modules\/[^/]+\/domain|shared)\/|(?<!\/src)\/shared\//u;
/** 使う側の症状（規則5）を調べるファイル。application も含む。 */
export const useSiteScope =
  /\/server\/src\/(?:modules\/[^/]+\/(?:domain|application)|shared)\/|(?<!\/src)\/shared\//u;
