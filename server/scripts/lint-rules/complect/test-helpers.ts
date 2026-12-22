/**
 * complect の試作ルールのテストで共通に使う、RuleTester と対象のパス。
 */
import { RuleTester } from "oxlint/plugins-dev";

export const tester = new RuleTester({
  languageOptions: { parserOptions: { lang: "ts" } },
});

export const domainFile = "/repo/server/src/modules/generation/domain/models.ts";
export const sharedFile = "/repo/server/src/shared/reading-values.ts";
export const applicationFile = "/repo/server/src/modules/generation/application/worker.ts";
export const infrastructureFile =
  "/repo/server/src/modules/generation/infrastructure/repository.ts";
export const testFile = "/repo/server/src/modules/generation/domain/models.test.ts";
