import type { AiActivity } from "#shared/ai-activity.ts";
import { t } from "../../../../shared/lib/i18n";

const labels = {
  edit: t("ファイルを書いています"),
  other: t("ツールを使っています"),
  read: t("ファイルを読んでいます"),
  run: t("コマンドを実行しています"),
  search: t("検索しています"),
  web: t("Web で調べています"),
} satisfies Record<Exclude<AiActivity["action"], "say">, string>;

/** 対応している AI が今していること。1行に収め、入りきらない分は title で見せる。 */
export function AiActivityNote({ activity }: { readonly activity: AiActivity }) {
  const text = toText(activity);
  return (
    <span className="ai-activity" title={text}>
      {text}
    </span>
  );
}

function toText({ action, detail }: AiActivity): string {
  if (action === "say") return detail ?? "";
  return detail === undefined ? labels[action] : t("{0}: {1}", labels[action], detail);
}
