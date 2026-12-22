import { describe, expect, it } from "vite-plus/test";

import { booleanFlagWithOptionalRule, nameStems } from "./boolean-flag-with-optional.ts";
import { applicationFile, domainFile, tester } from "./test-helpers.ts";

const invalid = (code: string, count = 1) => ({
  code,
  errors: Array.from({ length: count }, () => ({ messageId: "paired" })),
  filename: domainFile,
});
const valid = (code: string, filename = domainFile) => ({ code, filename });

describe("the words of a field name", () => {
  it("splits camelCase, drops common words and suffixes", () => {
    expect([...nameStems("creationKnown")]).toStrictEqual(["creat", "known"]);
    expect([...nameStems("createdAt")]).toStrictEqual(["creat"]);
    expect([...nameStems("revisitDays")]).toStrictEqual(["revisit", "day"]);
    expect([...nameStems("destination.newDeck")]).toStrictEqual(["new", "deck"]);
  });
});

describe("typed-values/boolean-flag-with-optional", () => {
  it("reports a boolean next to an optional field sharing a word of its name", () => {
    expect(() => {
      tester.run("boolean-flag-with-optional", booleanFlagWithOptionalRule, {
        invalid: [
          // 報告6の形：revisit と revisitDays
          invalid(
            "const S = z.object({ revisit: z.boolean().default(false), revisitDays: Days.nullable().default(null) });",
          ),
          // 報告7の形：creationKnown と createdAt
          invalid(
            "const S = z.object({ createdAt: Time.optional(), creationKnown: z.boolean().optional() });",
          ),
          invalid("type T = { revisit: boolean; revisitDays?: Days };"),
          // 名前で指した object の欄は、指した側からも見えるが1回だけ数える
          invalid(
            "const base = { revisit: z.boolean(), revisitDays: Days.nullable() };\nconst A = z.object({ ...base });\nconst B = z.object({ ...base, id: Id });",
          ),
        ],
        valid: [
          // 名前が重ならない、または相手の欄が必ずある
          valid("type T = { done: boolean; at: Time | null };"),
          valid("type T = { revisit: boolean; revisitDays: Days };"),
          // 良い例：判別共用体で有無を表す
          valid("type Reading = { kind: 'recent' } | { kind: 'revisit'; days: Days };"),
          valid("type T = { revisit: boolean; revisitDays: Days | null };", applicationFile),
        ],
      });
    }).not.toThrow();
  });
});
