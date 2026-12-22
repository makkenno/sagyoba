import { RuleTester } from "oxlint/plugins-dev";
import { describe, expect, it } from "vite-plus/test";

import { noPrimitiveDomainTypesRule } from "./no-primitive-domain-types.ts";

const tester = new RuleTester({
  languageOptions: { parserOptions: { lang: "ts" } },
});

const domain = "/repo/server/src/modules/library/domain/card.ts";
const application = "/repo/server/src/modules/library/application/service.ts";
const shared = "/repo/server/src/shared/values.ts";

const failing =
  (messageId: "type" | "zod") =>
  (code: string, filename = domain) => ({
    code,
    errors: [{ messageId }],
    filename,
  });
const invalid = failing("type");
const invalidZod = failing("zod");
const valid = (code: string, filename = domain) => ({ code, filename });

const typeCases = {
  invalid: [
    invalid("type Card = Readonly<{ title: string }>;"),
    invalid("interface Card { readonly count?: number | null }"),
    invalid("type Card = { tags: readonly string[] };"),
    invalid("type Card = { tags: ReadonlyArray<string> };"),
    invalid("type Lookup = { byName: ReadonlyMap<string, Card> };"),
    invalid("type Lookup = { [key: string]: Card };"),
    invalid("type Title = string;"),
    invalid("type Pair = readonly [Title, number];"),
    invalid("export const title = (value: string): Title => parse(value);"),
    invalid("export function count(card: Card): number { return 1; }"),
    invalid("type Port = { find(owner: UserId): Promise<string | null> };"),
    invalid("type Port = { save: (body: string) => Promise<void> };"),
    invalid("const helper = (text: string) => text.trim();", application),
    invalid("class Box { readonly label: string = ''; }", shared),
    invalid("type Mixed = Title | string;"),
    invalid("type Tagged = string & { readonly tag: 'x' };"),
    invalid("export const f = (...names: string[]) => names;"),
  ],
  valid: [
    valid("type Card = Readonly<{ title: Title; done: boolean }>;"),
    valid("type State = { kind: 'draft' } | { kind: 'done'; at: Timestamp };"),
    valid("type Status = 'a' | 'b'; type Count = 1 | 2;"),
    valid("export const parseTitle = (raw: unknown): Title => TitleSchema.parse(raw);"),
    valid("type Port = { find(owner: UserId): Promise<Card | null> };"),
    // 対象のパスの外とテストは調べない
    valid(
      "type Row = { title: string };",
      "/repo/server/src/modules/library/infrastructure/rows.ts",
    ),
    valid(
      "type Row = { title: string };",
      "/repo/server/src/modules/library/presentation/routes.ts",
    ),
    valid("type Row = { title: string };", "/repo/server/src/modules/library/domain/card.test.ts"),
    valid("type Row = { title: string };", "/repo/server/scripts/tool.ts"),
  ],
};

const zodCases = {
  invalid: [
    invalidZod("const S = z.object({ title: z.string().min(1) });"),
    invalidZod("const S = z.object({ ownerID: z.uuid() });"),
    invalidZod("const S = z.object({ createdAt: z.iso.datetime().nullable() });"),
    invalidZod("const S = z.object({ count: z.number().int() });"),
    invalidZod("const S = z.object({ ids: z.array(z.uuid()) });"),
    invalidZod("const S = z.object({ tags: z.string().array() });"),
    invalidZod("const S = z.object({ v: z.union([z.literal('a'), z.string()]) });"),
    invalidZod("const S = z.object({ v: z.coerce.number() });"),
    invalidZod("const S = z.object({ v: z.string().transform((s) => s.trim()) });"),
    invalidZod("export const TitleSchema = z.string().min(1);"),
    // 同じファイルの brand のない schema を通す欄と、型にした schema
    invalidZod("const Raw = z.string();\nconst S = z.object({ title: Raw.optional() });"),
    invalidZod("const Raw = z.string();\nexport type Title = z.infer<typeof Raw>;"),
    invalidZod("const Raw = z.string();\nexport { Raw };"),
  ],
  valid: [
    valid("const S = z.object({ title: z.string().min(1).brand<'Title'>() });"),
    valid("const S = z.object({ id: CardIdSchema.nullable(), done: z.boolean() });"),
    valid("const S = z.object({ kind: z.enum(['a', 'b']), n: z.literal(1) });"),
    valid("const S = z.object({ v: z.string().pipe(TitleSchema) });"),
    // brand を付ける前の部品は、外へ出さなければよい
    valid("const base = z.string().regex(/x/u);\nexport const ASchema = base.brand<'A'>();"),
    valid("const { id } = card;"),
  ],
};

// RuleTester は失敗した例があると例外を投げる。
describe("typed-values/no-primitive-domain-types", () => {
  it("reports primitive types in fields, parameters, returns and aliases regardless of the name", () => {
    expect(() => {
      tester.run("no-primitive-domain-types", noPrimitiveDomainTypesRule, typeCases);
    }).not.toThrow();
  });

  it("reports zod schemas without a brand", () => {
    expect(() => {
      tester.run("no-primitive-domain-types", noPrimitiveDomainTypesRule, zodCases);
    }).not.toThrow();
  });
});
