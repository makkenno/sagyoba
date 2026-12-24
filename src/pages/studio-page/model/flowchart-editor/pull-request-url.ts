import { z } from "zod";

const pattern =
  /^(?:https?:\/\/)?(?<place>[\w.-]+\.[a-z]+(?::\d+)?\/[\w.-]+\/(?<repository>[\w.-]+)\/pull\/(?<number>\d+))(?:[/?#]\S*)?$/iu;

const PullRequestUrlSchema = z.url().brand<"PullRequestUrl">();
type PullRequestUrl = z.infer<typeof PullRequestUrlSchema>;

export type PullRequest = {
  readonly number: string;
  readonly repository: string;
  /** 「/files」などの続きを除いた URL。 */
  readonly url: PullRequestUrl;
};

/** 貼り付けた PR の URL を読む。PR の URL でなければ undefined。 */
export function readPullRequest(text: string): PullRequest | undefined {
  const { number, place, repository } = pattern.exec(text.trim())?.groups ?? {};
  if (number === undefined || place === undefined || repository === undefined) return undefined;
  return { number, repository, url: PullRequestUrlSchema.parse(`https://${place}`) };
}
