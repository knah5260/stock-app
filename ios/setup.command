#!/bin/bash
# 韭菜紀錄 iOS：產生 Xcode 專案並打開
cd "$(dirname "$0")" || exit 1
if command -v xcodegen >/dev/null 2>&1; then
  XG=xcodegen
else
  echo "下載 XcodeGen（產生 Xcode 專案的工具）…"
  rm -rf /tmp/xcodegen-dl && mkdir -p /tmp/xcodegen-dl
  curl -fsSL -o /tmp/xcodegen-dl/xcodegen.zip https://github.com/yonaskolb/XcodeGen/releases/latest/download/xcodegen.zip || { echo "下載失敗，請確認網路"; exit 1; }
  unzip -q -o /tmp/xcodegen-dl/xcodegen.zip -d /tmp/xcodegen-dl
  XG=/tmp/xcodegen-dl/xcodegen/bin/xcodegen
fi
"$XG" generate && echo "完成，正在打開 Xcode…" && open JiuCai.xcodeproj
