#!/bin/bash
# 给本机的年度贺卡服务开一条 Cloudflare 临时公网通道（免注册）。
# 申请接口按出口 IP 限流，所以会自动重试；申请成功后通道在后台常驻，并阻止电脑空闲休眠。
#
#   bash public-link.sh            申请并启动，打印公网地址
#   bash public-link.sh stop       关闭通道
#   bash public-link.sh status     查看当前地址和状态
#
# 目录：~/Library/Application Support/nianka-tunnel/（日志、地址、进程号）
set -u
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
STATE="$HOME/Library/Application Support/nianka-tunnel"
BIN="$HOME/.local/share/nianka-tunnel/bin/cloudflared"
LOCAL="${LOCAL:-http://127.0.0.1:5173}"
TRIES="${TRIES:-40}"      # 最多重试多少次
GAP="${GAP:-50}"          # 每次间隔秒数
mkdir -p "$STATE"
URL_FILE="$STATE/url.txt"; PID_FILE="$STATE/pid"; LOG="$STATE/tunnel.log"

stop() {
  [ -f "$PID_FILE" ] && kill "$(cat "$PID_FILE")" 2>/dev/null
  pkill -f "cloudflared tunnel" 2>/dev/null
  rm -f "$PID_FILE" "$URL_FILE"
  echo "通道已关闭。"
}
status() {
  if [ -f "$PID_FILE" ] && ps -p "$(cat "$PID_FILE")" >/dev/null 2>&1; then
    echo "通道在运行，公网地址：$(cat "$URL_FILE" 2>/dev/null || echo 未知)"
  else
    echo "通道没有在运行。"
  fi
}
case "${1:-start}" in
  stop) stop; exit 0 ;;
  status) status; exit 0 ;;
esac

[ -x "$BIN" ] || { echo "找不到通道工具：$BIN"; exit 1; }
if [ -f "$PID_FILE" ] && ps -p "$(cat "$PID_FILE")" >/dev/null 2>&1; then
  echo "通道已经在运行：$(cat "$URL_FILE" 2>/dev/null)"; exit 0
fi

for ((i = 1; i <= TRIES; i++)); do
  nohup "$BIN" tunnel --url "$LOCAL" --no-autoupdate --loglevel info > "$LOG" 2>&1 &
  PID=$!
  for ((j = 0; j < 20; j++)); do
    sleep 1
    grep -q "trycloudflare.com\|failed with status" "$LOG" 2>/dev/null && break
  done
  URL="$(grep -o 'https://[a-z0-9-]*\.trycloudflare\.com' "$LOG" | tail -1)"
  if [ -n "$URL" ]; then
    echo "$PID" > "$PID_FILE"; echo "$URL" > "$URL_FILE"
    # 通道运行期间不让电脑空闲休眠（合盖仍会休眠，需要接电源并在设置里允许）
    nohup caffeinate -i -s -w "$PID" >/dev/null 2>&1 &
    echo "公网地址：$URL"
    exit 0
  fi
  kill "$PID" 2>/dev/null
  echo "第 $i 次申请被限流，${GAP} 秒后重试……" >&2
  sleep "$GAP"
done
echo "申请了 $TRIES 次都没成功（出口 IP 一直被限流）。稍后再运行一次本脚本。" >&2
exit 2
