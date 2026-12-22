/** 終わるのを待たずに動かす。失敗は onError に渡す。 */
export const runInBackground = (
  task: () => Promise<void>,
  onError: (error: unknown) => void,
): void => {
  const run = async () => {
    try {
      await task();
    } catch (error) {
      onError(error);
    }
  };
  void run();
};
