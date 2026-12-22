/** フォルダの中のファイルが変わったら、名前を渡す。ほかのファイルの名前も届くので、受け取る側で確かめる。返した関数で止める。 */
export type WatchFolder = (
  onChange: (name: unknown) => Promise<void>,
  onError: (error: unknown) => void,
) => () => void;
