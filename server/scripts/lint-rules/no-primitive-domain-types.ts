/**
 * `typed-values/no-primitive-domain-types`：domain・application・shared の型に、素の string / number と
 * brand のない zod の schema を使わない。名前は見ない。boolean、リテラル型、enum、ユニオンの判別は対象外。
 *
 * 次の場所を調べる。公開かどうかは見ない（工場関数が返すサービスのメソッドも公開の契約であり、
 * 構文だけでは判別できないため）。
 * - 型・interface の欄、索引の型、クラスの欄
 * - 関数・メソッドの引数と戻り値（`Promise<string>` などの型引数も開く）
 * - 素の型の別名（`type Title = string`）
 * - zod の object の欄、export した schema、`z.infer<typeof S>` で型にした schema
 *
 * parse する前の境界の入力は `unknown` で受ける。例外の一覧や設定による無効化は用意しない。
 * 対象のパスはこのファイルで決め、設定からは変えられない。
 */
import { defineRule } from "@oxlint/plugins";
import type { Context, ESTree } from "@oxlint/plugins";

import {
  isExportedDeclarator,
  isModuleLevel,
  keyName,
  parameterBinding,
  pathMatches,
  primitiveIn,
} from "./syntax.ts";
import { inferredSchema, zodVerdict } from "./zod-schemas.ts";

/** 検査するファイル。テストは除く。 */
const domainTypeScope =
  /\/server\/src\/(?:modules\/[^/]+\/(?:domain|application)|shared)\/|(?<!\/src)\/shared\//u;

type FunctionLike = ESTree.Node &
  Readonly<{
    params: readonly ESTree.ParamPattern[];
    returnType?: ESTree.TSTypeAnnotation | null;
  }>;
type Annotated = ESTree.Node &
  Readonly<{
    key: ESTree.PropertyKey;
    typeAnnotation?: ESTree.TSTypeAnnotation | null;
  }>;
type PropertyNode =
  | ESTree.ObjectProperty
  | ESTree.BindingProperty
  | ESTree.AssignmentTargetProperty;
type Schema = Readonly<{ node: ESTree.Node; root: string }>;
type Pending = Readonly<{ node: ESTree.Node; schema: string }>;

const fileChecker = (context: Context) => {
  /** 同じファイルで定義した、brand のない schema。 */
  const schemas = new Map<string, Schema>();
  /** 最上位で定義した schema のうち、外へ出る（export・`typeof`）もの。 */
  const published = new Set<string>();
  const moduleSchemas = new Map<string, Schema>();
  const pending: Pending[] = [];

  const type = (node: ESTree.Node, where: string, annotation: ESTree.TSType | null) => {
    const prim = primitiveIn(annotation);
    if (prim !== null) {
      context.report({ data: { prim, where }, messageId: "type", node });
    }
  };
  const zod = (node: ESTree.Node, where: string, root: string) => {
    context.report({ data: { root, where }, messageId: "zod", node });
  };
  const finish = () => {
    for (const item of pending) {
      const schema = schemas.get(item.schema);
      if (schema !== undefined) {
        zod(item.node, `欄（\`${item.schema}\` を通す）`, schema.root);
      }
    }
    for (const [name, schema] of moduleSchemas) {
      if (published.has(name)) {
        zod(schema.node, `schema \`${name}\``, schema.root);
      }
    }
  };
  return { finish, moduleSchemas, pending, published, schemas, type, zod };
};

type FileChecker = ReturnType<typeof fileChecker>;

const signature = (check: FileChecker, node: FunctionLike) => {
  for (const param of node.params) {
    const binding = parameterBinding(param);
    const label = binding.name === null ? "引数" : `引数 \`${binding.name}\``;
    check.type(param, label, binding.type);
  }
  if (node.returnType !== null && node.returnType !== undefined) {
    check.type(node.returnType, "戻り値", node.returnType.typeAnnotation);
  }
};

const field = (check: FileChecker, node: Annotated) => {
  const name = keyName(node.key);
  check.type(
    node,
    name === null ? "欄" : `欄 \`${name}\``,
    node.typeAnnotation?.typeAnnotation ?? null,
  );
};

const index = (check: FileChecker, node: ESTree.TSIndexSignature) => {
  for (const parameter of node.parameters) {
    check.type(node, "索引のキー", parameter.typeAnnotation.typeAnnotation);
  }
  check.type(node, "索引の値", node.typeAnnotation.typeAnnotation);
};

const alias = (check: FileChecker, node: ESTree.TSTypeAliasDeclaration) => {
  check.type(node, `型 \`${node.id.name}\` の定義`, node.typeAnnotation);
  const schema = inferredSchema(node.typeAnnotation);
  if (schema !== null) {
    check.published.add(schema);
  }
};

const declarator = (check: FileChecker, node: ESTree.VariableDeclarator) => {
  if (node.id.type !== "Identifier" || node.init === null) {
    return;
  }
  const verdict = zodVerdict(node.init);
  if (verdict.kind !== "primitive") {
    return;
  }
  const schema = { node, root: verdict.root };
  check.schemas.set(node.id.name, schema);
  if (isModuleLevel(node)) {
    check.moduleSchemas.set(node.id.name, schema);
  }
  if (isExportedDeclarator(node)) {
    check.published.add(node.id.name);
  }
};

const property = (check: FileChecker, node: PropertyNode) => {
  // `const { id } = x` のような分割代入は schema ではない。
  if (node.parent.type !== "ObjectExpression") {
    return;
  }
  const name = keyName(node.key);
  const where = name === null ? "欄" : `欄 \`${name}\``;
  const verdict = zodVerdict(node.value);
  if (verdict.kind === "primitive") {
    check.zod(node, where, verdict.root);
  }
  if (verdict.kind === "reference") {
    check.pending.push({ node, schema: verdict.name });
  }
};

const exportSpecifier = (check: FileChecker, node: ESTree.ExportSpecifier) => {
  if (node.local.type === "Identifier") {
    check.published.add(node.local.name);
  }
};

const visitors = (context: Context) => {
  const check = fileChecker(context);
  const fn = (node: FunctionLike) => {
    signature(check, node);
  };
  return {
    ArrowFunctionExpression: fn,
    ExportSpecifier: (node: ESTree.ExportSpecifier) => {
      exportSpecifier(check, node);
    },
    FunctionDeclaration: fn,
    FunctionExpression: fn,
    "Program:exit"() {
      check.finish();
    },
    Property: (node: PropertyNode) => {
      property(check, node);
    },
    PropertyDefinition: (node: ESTree.PropertyDefinition) => {
      field(check, node);
    },
    TSCallSignatureDeclaration: fn,
    TSConstructSignatureDeclaration: fn,
    TSConstructorType: fn,
    TSDeclareFunction: fn,
    TSFunctionType: fn,
    TSIndexSignature: (node: ESTree.TSIndexSignature) => {
      index(check, node);
    },
    TSMethodSignature: fn,
    TSPropertySignature: (node: ESTree.TSPropertySignature) => {
      field(check, node);
    },
    TSTypeAliasDeclaration: (node: ESTree.TSTypeAliasDeclaration) => {
      alias(check, node);
    },
    VariableDeclarator: (node: ESTree.VariableDeclarator) => {
      declarator(check, node);
    },
  };
};

export const noPrimitiveDomainTypesRule = defineRule({
  create(context) {
    return pathMatches(context.filename, domainTypeScope) ? visitors(context) : {};
  },
  meta: {
    docs: {
      description:
        "domain・application・shared の型に、素の string / number と brand のない zod の schema を使わない。",
    },
    messages: {
      type: "{{where}}に素の `{{prim}}` があります。brand の付いた型（`SyncedFileName`、`CommentId` など）にしてください。parse する前の入力は `unknown` で受けます。例外は作れません。",
      zod: '{{where}}の `{{root}}` に brand がありません。`.brand<"...">()` を付けた schema を使ってください。例外は作れません。',
    },
    schema: [],
    type: "problem",
  },
});
