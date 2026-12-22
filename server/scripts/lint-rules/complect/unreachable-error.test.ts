import { describe, expect, it } from "vite-plus/test";

import {
  applicationFile,
  domainFile,
  infrastructureFile,
  sharedFile,
  tester,
  testFile,
} from "./test-helpers.ts";
import { unreachableErrorRule } from "./unreachable-error.ts";

const invalid = (code: string, filename = domainFile) => ({
  code,
  errors: [{ messageId: "unreachable" }],
  filename,
});
const valid = (code: string, filename = domainFile) => ({ code, filename });

describe("typed-values/unreachable-error", () => {
  it("reports errors thrown for states the types do not rule out", () => {
    expect(() => {
      tester.run("unreachable-error", unreachableErrorRule, {
        invalid: [
          // 報告1の形（削除した予想のモジュールの transitions.ts の requirePlan）
          invalid(
            "const requirePlan = (record) => { if (record.plan === null) { throw new Error('unreachable'); } return record.plan; };",
          ),
          invalid("function f() { throw new Error('Unreachable state'); }", applicationFile),
          invalid('function f() { throw new Error("unreachable"); }', sharedFile),
        ],
        valid: [
          valid("function f() { throw new Error('期限が切れました。'); }"),
          valid("function f() { throw new RangeError('unreachable'); }"),
          valid("function f(message) { throw new Error(message); }"),
          // 対象のパスの外とテスト
          valid("function f() { throw new Error('unreachable'); }", infrastructureFile),
          valid("function f() { throw new Error('unreachable'); }", testFile),
        ],
      });
    }).not.toThrow();
  });
});
