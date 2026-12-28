export type KeptLineRules = {
  readonly linePatterns: readonly RegExp[];
  readonly beforeTargetsAfterPatterns: readonly RegExp[];
  readonly canParseKey?: (key: string, line: string) => boolean;
  readonly isDepthNeutralBlock?: (line: string) => boolean;
  readonly blockContents: "box" | "statements";
  readonly toClassLine?: (key: string, classNames: string) => string;
};

type ToKey = (rawName: string) => string | undefined;
type LineKeeper = (line: string) => readonly string[];

export const commentPattern = /^\s*%%(?!\{)(?!\s*layout\s)(?!\s*sagyoba-mode:)/u;
export const classDefPattern = /^\s*classDef\s/u;
export const accessibilityPattern = /^[ \t]*acc(?:Title[ \t]*:.*|Descr[ \t]*(?::.*|\{[^}]*\}))/gmu;
const quotedTextPattern = /"[^"]*"/gu;
const inlineClassPattern =
  /([\p{L}\p{N}_]+(?:-[\p{L}\p{N}_]+)*)(?:~[^~]+~)?(?:@?[[({>]+[^\])}]*[\])}]+)?:::([\p{L}\p{N}_-]+(?:,[\p{L}\p{N}_-]+)*)/gu;
const directionPattern = /^\s*direction\s+(?:TB|TD|BT|LR|RL)\s*;?\s*$/u;

export function keepTargets(
  match: RegExpExecArray | null,
  toTarget: (target: string) => number | string | undefined,
): readonly string[] {
  if (match === null) return [];
  const [, before, targets, after] = match;
  const kept = targets
    .split(",")
    .map((target) => toTarget(target.trim()))
    .filter((target) => target !== undefined);

  return kept.length === 0 ? [] : [`${before}${kept.join(",")}${after}`];
}

type KeptLines = {
  readonly footer: readonly string[];
  readonly afterTypeLine: readonly string[];
};

export function toKeptDiagramLines(
  previousText: string,
  rules: KeptLineRules,
  toKey: ToKey,
): KeptLines {
  const lines = toStatementLines(previousText, rules);
  const toWritableKey = (rawName: string, line: string) => {
    const key = toKey(rawName);
    return key === undefined || rules.canParseKey?.(key, line) === false ? undefined : key;
  };
  const keepers: readonly LineKeeper[] = [
    (line) => (rules.linePatterns.some((pattern) => pattern.test(line)) ? [line] : []),
    ...rules.beforeTargetsAfterPatterns.map(
      (pattern): LineKeeper =>
        (line) =>
          keepTargets(pattern.exec(line), (rawName) => toWritableKey(rawName, line)),
    ),
    (line) => keepInlineClasses(line, rules, toWritableKey),
  ];

  return {
    footer: [
      ...(previousText.match(accessibilityPattern) ?? []),
      ...lines.flatMap(({ text }) =>
        commentPattern.test(text) ? [text] : keepers.flatMap((keep) => keep(text)),
      ),
    ],
    afterTypeLine: lines
      .filter(({ depth, text }) => depth === 0 && directionPattern.test(text))
      .map(({ text }) => text),
  };
}

type StatementLine = { readonly depth: number; readonly text: string };

function toStatementLines(text: string, rules: KeptLineRules): readonly StatementLine[] {
  const openBlockDepths: number[] = [];
  const toDepth = () => openBlockDepths.reduce((sum, weight) => sum + weight, 0);
  const lines = text.split(/\r?\n/u).map((line) => {
    if (commentPattern.test(line)) return { depth: toDepth(), text: line };
    if (line.trim() === "}") openBlockDepths.pop();
    const statement = { depth: toDepth(), text: line };
    if (line.trimEnd().endsWith("{")) {
      openBlockDepths.push(rules.isDepthNeutralBlock?.(line) === true ? 0 : 1);
    }
    return statement;
  });
  return rules.blockContents === "statements"
    ? lines
    : lines.filter((line) => line.depth === 0 || commentPattern.test(line.text));
}

function keepInlineClasses(
  line: string,
  { toClassLine }: KeptLineRules,
  toWritableKey: (rawName: string, line: string) => string | undefined,
): readonly string[] {
  if (toClassLine === undefined) return [];
  return readInlineClasses(line).flatMap(({ classNames, rawName }) => {
    const key = toWritableKey(rawName, line);
    return key === undefined ? [] : [toClassLine(key, classNames)];
  });
}

export function readInlineClasses(
  line: string,
): readonly { readonly classNames: string; readonly rawName: string }[] {
  return [...line.replaceAll(quotedTextPattern, "").matchAll(inlineClassPattern)].map(
    ([, rawName, classNames]) => ({ classNames, rawName }),
  );
}
