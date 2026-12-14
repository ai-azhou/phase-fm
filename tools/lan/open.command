#!/bin/zsh
set -eu
cd "$(dirname "$0")"
export PYTHONDONTWRITEBYTECODE=1
if command -v python3 > /dev/null; then
  exec python3 -B server/serve.py
fi
echo "请先安装 Python 3.9 或更新版本。"
read -r '?按回车键退出。'
