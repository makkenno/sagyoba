/** フォルダの中のファイルの扱い方。AI が読む説明の一部。 */
export const folderGuide = `## Folders

People can sort the files into folders inside the parent folder. A file is known everywhere by its name alone: in links, in \`file\`, and in the names of comment files. So links and comments keep working when a file moves, and a name must be used only once in all folders.

- When you are given a file name and it is not directly in the parent folder, look for it in the folders, for example with \`find\`. In \`state.json\`, \`path\` says where the open file is.
- You can make folders and move files with ordinary commands such as \`mkdir\` and \`mv\`. Do not move the comment file, and do not change links. Keep the name of the file.
- Before you make a file, check that no folder has a file with that name. If two files have the same name, the page shows only one of them.
- Sort files into folders only when the person asks for it.`;
