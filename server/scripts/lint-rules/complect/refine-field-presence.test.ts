import { describe, expect, it } from "vite-plus/test";

import { refineFieldPresenceRule } from "./refine-field-presence.ts";
import { applicationFile, domainFile, tester } from "./test-helpers.ts";

const invalid = (code: string) => ({
  code,
  errors: [{ messageId: "refine" }],
  filename: domainFile,
});
const valid = (code: string, filename = domainFile) => ({ code, filename });

describe("typed-values/refine-field-presence", () => {
  it("reports refinements that tie the presence or values of two fields", () => {
    expect(() => {
      tester.run("refine-field-presence", refineFieldPresenceRule, {
        invalid: [
          // 報告8の形
          invalid(
            "const S = z.object({ practice: P, transition: T }).refine((review) => review.practice !== true || review.transition === undefined);",
          ),
          // 報告3の形：分割代入で取り出した欄も数える
          invalid(
            "const S = z.object({ intervalDays: D, scheduling: A }).refine((state) => { const { scheduling } = state; if (scheduling === undefined) { return true; } return scheduling.days === state.intervalDays; });",
          ),
          invalid(
            "const S = Base.superRefine(({ mode, closing }, ctx) => { if (mode === 'choice' && closing !== null) { ctx.addIssue('x'); } });",
          ),
        ],
        valid: [
          // 大小比較だけ
          valid("const S = z.object({ from: T, to: T }).refine((v) => v.from <= v.to);"),
          // 欄を1つしか読まない
          valid("const S = z.object({ a: A }).refine((v) => v.a !== null);"),
          valid("const S = Title.refine((s) => s.length > 0);"),
          valid(
            "const S = z.object({ a: A, b: B }).refine((v) => v.a === null || v.b === null);",
            applicationFile,
          ),
        ],
      });
    }).not.toThrow();
  });
});
