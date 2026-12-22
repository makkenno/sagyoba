import type { AiName, CommentText } from "./values.ts";

/** 「@Haru」のように、名前で呼んでいるか。「@Haruka」や、メールアドレスの中は数えない。 */
export function isMentioned(text: CommentText, name: AiName): boolean {
  return toMentionPattern([name]).test(text);
}

/** どれかの名前を呼ぶ「@名前」に合う正規表現。「Claude Code」と「Claude」では、長いほうを先に見る。 */
export function toMentionPattern(names: readonly AiName[]): RegExp {
  const choices = names
    .toSorted((left, right) => right.length - left.length)
    .map((name) => name.replaceAll(/[\\^$.*+?()[\]{}|/]/gu, String.raw`\$&`));
  return new RegExp(String.raw`(?<![\w.])@(?:${choices.join("|")})(?![\w-])`, "iu");
}
