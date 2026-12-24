import { expect, it } from "vite-plus/test";
import { readPullRequest } from "./pull-request-url";

it.each([
  "https://github.com/acme/shop/pull/12",
  "  https://github.com/acme/shop/pull/12/files#diff-1  ",
  "https://github.com/acme/shop/pull/12?w=1",
  "github.com/acme/shop/pull/12",
])("reads the pull request in %j", (text) => {
  expect(readPullRequest(text)).toEqual({
    number: "12",
    repository: "shop",
    url: "https://github.com/acme/shop/pull/12",
  });
});

it.each([
  "",
  "https://github.com/acme/shop",
  "https://github.com/acme/shop/issues/12",
  "https://github.com/acme/shop/pull/12 and more",
  "https://github.com/acme/shop/pull/12abc",
])("does not read %j", (text) => {
  expect(readPullRequest(text)).toBeUndefined();
});
