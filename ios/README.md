# 韭菜紀錄 iOS（自用版）

iPhone App ＋ 桌面小工具 ＋ Apple Watch App。持股來自網頁版「選單 → Apple Watch 捷徑」的網址，報價來自 zq-quote 報價中轉站。

## 第一次安裝
1. 打開「終端機」，貼上：`bash ~/Downloads/韭菜紀錄-iOS/setup.command`（會產生 JiuCai.xcodeproj 並打開 Xcode）
2. Xcode → 設定 → Accounts → 加入你的 Apple ID
3. 左邊點最上面的 JiuCai 專案 → TARGETS 裡的 JiuCai、JiuCaiWidget、JiuCaiWatch 三個，各自在「Signing & Capabilities」的 Team 選你的名字（Personal Team）
4. iPhone 用線接上 Mac，iPhone「設定 → 隱私權與安全性 → 開發者模式」打開（會重新開機）
5. Xcode 上方選你的 iPhone，按 ▶︎ 執行
6. 第一次 iPhone 會擋：設定 → 一般 → VPN 與裝置管理 → 信任你的 Apple ID

## 每 7 天
App 打不開時，接上 iPhone（或同一個 Wi-Fi）在 Xcode 按一次 ▶︎ 就好，資料不會不見。
