/**
 * 同じ名前のカードがあれば、名前の後ろに番号を付ける。
 * コメントはカードの名前で付く先を決めるので、同じ名前だと、前のカードのコメントが新しいカードに移ってしまう。
 * 今の名前（currentTitle）を変えていなければ、もともと同じ名前のカードがあっても付けない。
 */
export function toUniqueCardText(
  cardText: string,
  titles: readonly string[],
  currentTitle?: string,
): string {
  const [firstLine, ...note] = cardText.trim().split("\n");
  const title = firstLine.trim();
  let unique = title;
  for (let count = 2; unique !== currentTitle && titles.includes(unique); count += 1)
    unique = `${title} (${count})`;
  return [unique, ...note].join("\n");
}
