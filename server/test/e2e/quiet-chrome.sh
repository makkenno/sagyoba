#!/bin/sh
# 出力を捨てて Chrome を起動する。理由は quiet-chrome.ts にある。
exec "$E2E_CHROME_PATH" "$@" >/dev/null 2>&1
