/**
 * `typed-values/boolean-flag-with-optional`：boolean の欄と、その名前の語（`revisit`、`creation`）を含む別の欄が、
 * 同じ型にあり、別の欄が null や undefined になりうる（`revisitDays`、`createdAt`）。組ごとに報告する。
 *
 * boolean で別の欄の有無が決まる形で、判別共用体にすれば型で表せる。
 * 語は camelCase で分け、小文字にし、語尾（-ion、-ed、-ing、-s など）を落として比べる。
 * `is`・`has`・`at`・`id` のような語は比べない。対象は domain と shared（テストを除く）。
 * 例外の一覧はない。
 */
import { defineRule } from "@oxlint/plugins";
import type { Context } from "@oxlint/plugins";

import { pathMatches } from "../syntax.ts";
import { typeScope } from "./file-index.ts";
import { shapeVisitors } from "./shape-visitors.ts";
import type { Field, Shape } from "./shapes.ts";

const ignoredWords = new Set([
  "a",
  "an",
  "at",
  "by",
  "can",
  "did",
  "has",
  "have",
  "id",
  "ids",
  "in",
  "is",
  "of",
  "on",
  "should",
  "the",
  "to",
  "was",
  "will",
]);
const suffixes = ["ion", "ing", "ed", "es", "s", "e"];

const stem = (word: string): string => {
  for (const suffix of suffixes) {
    if (word.endsWith(suffix) && word.length - suffix.length >= 3) {
      return word.slice(0, -suffix.length);
    }
  }
  return word;
};

/** 欄の名前（入れ子なら最後の部分）の語の語幹。 */
export const nameStems = (name: string): ReadonlySet<string> => {
  const last = name.split(".").at(-1) ?? name;
  const words = last
    .replaceAll(/(?<lower>[a-z0-9])(?<upper>[A-Z])/gu, "$<lower> $<upper>")
    .replaceAll(/(?<acronym>[A-Z]+)(?<word>[A-Z][a-z])/gu, "$<acronym> $<word>")
    .toLowerCase()
    .split(/[^a-z0-9]+/u)
    .filter((word) => word.length > 0 && !ignoredWords.has(word));
  return new Set(words.map(stem));
};

const sharesWord = (left: Field, right: Field): boolean => {
  const stems = nameStems(right.name);
  return [...nameStems(left.name)].some((word) => stems.has(word));
};

/** 報告済みの boolean の欄の節と、組にした欄の名前。 */
type Reported = Map<unknown, Set<string>>;

/** 初めての組なら記録して true。名前で指した object の欄は、指した側と指された側の両方に出るため。 */
const firstTime = (reported: Reported, node: unknown, key: string) => {
  const keys = reported.get(node) ?? new Set<string>();
  reported.set(node, keys);
  if (keys.has(key)) {
    return false;
  }
  keys.add(key);
  return true;
};

const reportPairs = (context: Context, shape: Shape, flag: Field, reported: Reported) => {
  for (const partner of shape.fields) {
    if (
      partner !== flag &&
      partner.optional &&
      sharesWord(flag, partner) &&
      firstTime(reported, flag.node, partner.name.split(".").at(-1) ?? "")
    ) {
      context.report({
        data: { flag: flag.name, partner: partner.name },
        messageId: "paired",
        node: flag.node,
      });
    }
  }
};

export const booleanFlagWithOptionalRule = defineRule({
  create(context) {
    if (!pathMatches(context.filename, typeScope)) {
      return {};
    }
    const reported: Reported = new Map();
    return shapeVisitors((shapes) => {
      for (const shape of shapes) {
        for (const flag of shape.fields) {
          if (flag.kind.kind === "boolean") {
            reportPairs(context, shape, flag, reported);
          }
        }
      }
    });
  },
  meta: {
    docs: {
      description: "boolean の欄と、その boolean で有無が決まる欄を同じ型に並べない。",
    },
    messages: {
      paired:
        "boolean の欄 `{{flag}}` と、名前が重なる なくてもよい欄 `{{partner}}` が同じ型にあります。boolean で有無が決まるなら、判別共用体にしてください。例外は作れません。",
    },
    schema: [],
    type: "problem",
  },
});
