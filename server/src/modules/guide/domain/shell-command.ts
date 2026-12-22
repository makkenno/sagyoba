import { z } from "zod";

/** AI が端末で動かすコマンド。 */
const ShellCommandSchema = z.string().min(1).brand<"ShellCommand">();
export type ShellCommand = z.infer<typeof ShellCommandSchema>;

/** コマンドに渡す言葉1つ。まだ囲んでいない。 */
export const ShellWordSchema = z.string().brand<"ShellWord">();
type ShellWord = z.infer<typeof ShellWordSchema>;

/** 囲んだ言葉。シェルの行にそのまま書ける。 */
const QuotedWordSchema = z.string().min(1).brand<"QuotedWord">();
type QuotedWord = z.infer<typeof QuotedWordSchema>;

/**
 * シェルに、どの文字も命令として読ませない。
 * 二重引用符の中では $(...) などが動くので、単一引用符で囲む。cmd.exe では単一引用符が効かないので、Windows では二重引用符を使う。
 */
const quote = (text: ShellWord, platform: NodeJS.Platform): QuotedWord =>
  QuotedWordSchema.parse(
    platform === "win32" ? JSON.stringify(text) : `'${text.replaceAll("'", String.raw`'\''`)}'`,
  );

/**
 * Windows の二重引用符の中でも、シェルが命令や変数として読む文字。
 * PowerShell は、曲がった二重引用符でも囲みを終える。
 */
const liveOnWindows = /["$%`\u201C-\u201E]/u;

/** Node.js で動かすコマンドの1行。 */
export const toNodeCommand = (
  words: readonly ShellWord[],
  platform: NodeJS.Platform,
): ShellCommand => {
  // 改行などがあると、AI が読む説明の行が途中で切れ、続きが説明の文に見える。
  if (words.some((word) => /\p{Cc}/u.test(word))) {
    throw new Error(
      "Sagyoba cannot open a folder whose path has a line break or a control character.",
    );
  }
  if (platform === "win32" && words.some((word) => liveOnWindows.test(word))) {
    throw new Error(
      'Sagyoba cannot open a folder whose path has ", $, %, or ` on Windows, because a shell could run a part of the path.',
    );
  }
  return ShellCommandSchema.parse(
    ["node", ...words.map((word) => quote(word, platform))].join(" "),
  );
};
