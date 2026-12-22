import { describe, expect, it } from "vite-plus/test";
import { cycleViolations, dependencyViolation } from "./architecture-rules.ts";

describe("依存の方向", () => {
  it("domainからファイルの読み書きを参照できません", () => {
    expect(
      dependencyViolation({
        source: "modules/library/domain/card.ts",
        target: "node:fs/promises",
      }),
    ).toBeDefined();
  });

  it("domainから同じモジュールの保存実装を参照できません", () => {
    expect(
      dependencyViolation({
        source: "modules/library/domain/card.ts",
        target: "modules/library/infrastructure/sqlite.ts",
      }),
    ).toBeDefined();
  });

  it("別モジュールの内部へ参照できません", () => {
    expect(
      dependencyViolation({
        source: "modules/learning/application/review.ts",
        target: "modules/library/domain/card.ts",
      }),
    ).toBeDefined();
  });

  it("applicationから公開契約を参照できます", () => {
    expect(
      dependencyViolation({
        source: "modules/learning/application/review.ts",
        target: "modules/library/public.ts",
      }),
    ).toBeUndefined();
  });

  it("domainから別モジュールの公開契約も参照できません", () => {
    expect(
      dependencyViolation({
        source: "modules/learning/domain/review.ts",
        target: "modules/library/public.ts",
      }),
    ).toBeDefined();
  });

  it("保存実装から通信の入口を参照できません", () => {
    expect(
      dependencyViolation({
        source: "modules/library/infrastructure/db.ts",
        target: "modules/library/presentation/routes.ts",
      }),
    ).toBeDefined();
  });

  it("通信の入口からファイルの読み書きを参照できません", () => {
    expect(
      dependencyViolation({
        source: "modules/library/presentation/routes.ts",
        target: "node:fs/promises",
      }),
    ).toBeDefined();
  });

  it("domainから画面と共通の決まりを参照できます", () => {
    expect(
      dependencyViolation({
        source: "modules/library/domain/card.ts",
        target: "../../shared/comment-log.ts",
      }),
    ).toBeUndefined();
  });

  it.each(["modules/library/domain/card.ts", "shared/values.ts"])(
    "%sから、値の形を決めるzodだけは参照できます",
    (source) => {
      expect(dependencyViolation({ source, target: "zod" })).toBeUndefined();
      expect(dependencyViolation({ source, target: "ws" })).toBeDefined();
    },
  );
});

describe("循環参照", () => {
  it("循環参照を検出します", () => {
    expect(
      cycleViolations([
        { source: "a", target: "b" },
        { source: "b", target: "a" },
      ]),
    ).toHaveLength(1);
  });
});
