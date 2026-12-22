export type RunInOrder = <T>(task: () => Promise<T>) => Promise<T>;

/** 渡した仕事を、1つずつ順に動かす。前の仕事が失敗しても、次は動かす。 */
export const createRunInOrder = (): RunInOrder => {
  let last: Promise<unknown> = Promise.resolve();
  return async (task) => {
    const previous = last;
    const run = async () => {
      await previous;
      return await task();
    };
    const result = run();
    last = Promise.allSettled([result]);
    return await result;
  };
};
