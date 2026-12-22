/** 一覧に出す更新日時。今年なら日付と時刻、前の年なら年を入れた日付にする。 */
export function toUpdatedAtLabel(updatedAt: string, now = new Date()): string {
  const date = new Date(updatedAt);
  const monthAndDay = `${date.getMonth() + 1}/${date.getDate()}`;
  if (date.getFullYear() !== now.getFullYear()) return `${date.getFullYear()}/${monthAndDay}`;

  return `${monthAndDay} ${toTime(date)}`;
}

/** これからの日時。年をまたいでも、時刻まで出す。 */
export function toUpcomingLabel(at: string, now = new Date()): string {
  const date = new Date(at);
  const label = toUpdatedAtLabel(at, now);
  return date.getFullYear() === now.getFullYear() ? label : `${label} ${toTime(date)}`;
}

function toTime(date: Date): string {
  return `${date.getHours()}:${String(date.getMinutes()).padStart(2, "0")}`;
}
