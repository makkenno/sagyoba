/** マインドマップの書き方。AI が読む説明の一部。 */
export const mindmapGuide = `## Mind maps

A mind map is a .mmd file that starts with \`mindmap\`. The indent says which branch an item belongs to:

    mindmap
      Cafe
        Menu
          Yuzu tea
          Sakura latte
        Shop

- Write exactly one center, the item with the smallest indent. Every other item goes under it. An empty item cannot be read.
- Put the text in \`["…"]\` when it contains brackets, quotes, or other symbols: \`["Menu (spring)"]\`. Write a line break as \`<br/>\`.
- The page places the branches by itself, so do not write \`%% layout\` lines. Shapes, icons, and classes stay in the file, but the page does not draw them.
- In a comment, the name of a branch is its text. When several branches have the same text, it is \`parent/text\`, and \`parent/text:2\` for the second one under the same parent.
- Keep the text of a branch when you can. Comments on a branch stay with its text.`;
