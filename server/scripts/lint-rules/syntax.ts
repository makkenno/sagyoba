/**
 * Oxlint の jsPlugin から使う、構文木の読み取り。型情報は使わない。
 */
import type { ESTree } from "@oxlint/plugins";

type Element = ESTree.TSTupleElement;

const primitiveKeywords = new Map<string, string>([
  ["TSNumberKeyword", "number"],
  ["TSStringKeyword", "string"],
]);

/** 型引数の中の値を見る入れ物の型。 */
const containers = new Set([
  "Array",
  "Map",
  "Promise",
  "PromiseLike",
  "Readonly",
  "ReadonlyArray",
  "ReadonlyMap",
  "ReadonlySet",
  "Record",
  "Set",
]);

/** `Foo` のような識別子だけの型参照なら、その名前。 */
const referenceName = (type: Element): string | null =>
  type.type === "TSTypeReference" && type.typeName.type === "Identifier"
    ? type.typeName.name
    : null;

const wrapped = (type: Element): readonly Element[] | null => {
  if (type.type === "TSUnionType" || type.type === "TSIntersectionType") {
    return type.types;
  }
  if (type.type === "TSArrayType") {
    return [type.elementType];
  }
  if (type.type === "TSTupleType") {
    return type.elementTypes;
  }
  if (type.type === "TSNamedTupleMember") {
    return [type.elementType];
  }
  return null;
};

const annotated = (type: Element): readonly Element[] => {
  if (
    type.type === "TSParenthesizedType" ||
    type.type === "TSOptionalType" ||
    type.type === "TSRestType" ||
    (type.type === "TSTypeOperator" && type.operator === "readonly")
  ) {
    return [type.typeAnnotation];
  }
  const name = referenceName(type);
  if (name !== null && containers.has(name) && type.type === "TSTypeReference") {
    return type.typeArguments?.params ?? [];
  }
  return [];
};

/**
 * 中身を調べる型。ユニオン、交差、配列、タプル、`readonly`、入れ物の型引数を開く。
 * 型の字面（`{ ... }`）と関数の型は、その欄や引数を別に調べるので開かない。
 */
const innerTypes = (type: Element): readonly Element[] => wrapped(type) ?? annotated(type);

/** 型の中に素の `string` / `number` があれば、その名前。 */
export const primitiveIn = (type: Element | null | undefined): string | null => {
  if (type === null || type === undefined) {
    return null;
  }
  const keyword = primitiveKeywords.get(type.type);
  if (keyword !== undefined) {
    return keyword;
  }
  for (const inner of innerTypes(type)) {
    const found = primitiveIn(inner);
    if (found !== null) {
      return found;
    }
  }
  return null;
};

export type Binding = Readonly<{
  name: string | null;
  type: ESTree.TSType | null;
}>;

const annotationOf = (
  node: Readonly<{ typeAnnotation?: ESTree.TSTypeAnnotation | null }>,
): ESTree.TSType | null => node.typeAnnotation?.typeAnnotation ?? null;

/** 引数の名前と型注釈。分割代入の引数は名前を持たない。 */
export const parameterBinding = (param: ESTree.ParamPattern): Binding => {
  if (param.type === "TSParameterProperty") {
    return parameterBinding(param.parameter);
  }
  if (param.type === "AssignmentPattern") {
    return {
      name: param.left.type === "Identifier" ? param.left.name : null,
      type: annotationOf(param.left),
    };
  }
  if (param.type === "RestElement") {
    return {
      name: param.argument.type === "Identifier" ? param.argument.name : null,
      type: annotationOf(param),
    };
  }
  return {
    name: param.type === "Identifier" ? param.name : null,
    type: annotationOf(param),
  };
};

/** 欄の名前。計算されたキーは対象外。 */
export const keyName = (key: ESTree.PropertyKey): string | null => {
  if (key.type === "Identifier") {
    return key.name;
  }
  if (key.type === "Literal" && typeof key.value === "string") {
    return key.value;
  }
  return null;
};

/** モジュールの最上位で宣言された変数か。`export const` も含む。 */
export const isModuleLevel = (node: ESTree.VariableDeclarator): boolean => {
  const owner = node.parent.parent;
  return (
    owner?.type === "Program" ||
    (owner?.type === "ExportNamedDeclaration" && owner.parent?.type === "Program")
  );
};

/** `export const` で宣言された変数か。 */
export const isExportedDeclarator = (node: ESTree.VariableDeclarator): boolean =>
  node.parent.parent?.type === "ExportNamedDeclaration";

/** 検査の対象のパスか。パスの区切りは `/` にそろえて比べる。 */
export const pathMatches = (filename: string, pattern: RegExp): boolean =>
  pattern.test(filename.replaceAll("\\", "/")) && !/\.(?:test|spec)\.ts$/u.test(filename);
