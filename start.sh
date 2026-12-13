#!/usr/bin/env bash
# 启动《给自己的年度贺卡》。读取同目录下的 .env（如果有），然后在前台运行服务。
# 用法：./start.sh          默认监听 0.0.0.0:3000
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")"

if [ -f .env ]; then
  set -a
  # shellcheck disable=SC1091
  . ./.env
  set +a
fi

export PORT="${PORT:-3000}"
export HOST="${HOST:-0.0.0.0}"

exec node server.js
