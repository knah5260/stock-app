import SwiftUI

struct ContentView: View {
    @EnvironmentObject var model: PhoneModel
    @ObservedObject private var live = LiveManager.shared
    @Environment(\.scenePhase) private var phase
    @Environment(\.openURL) private var openURL

    var body: some View {
        NavigationStack {
            List {
                if model.holdings.isEmpty {
                    setupSection
                } else if let s = model.summary {
                    Section { header(s) }
                    Section {
                        if live.running {
                            Button("關閉即時動態", role: .destructive) { live.stop() }
                        } else {
                            Button("開啟即時動態（鎖定畫面・動態島）") { live.start(with: s) }
                        }
                    } footer: {
                        Text("App 開著時每 5 秒更新；切到背景後由 iOS 安排偶爾更新，打開 App 就會立刻更新。收盤後會自動結束。")
                    }
                    Section("持股") {
                        ForEach(s.items) { row($0) }
                    }
                } else {
                    Section { HStack { ProgressView(); Text("讀取中…").foregroundStyle(.secondary) } }
                }
                if let e = model.error {
                    Section { Text(e).foregroundStyle(.orange) }
                }
                Section {
                    Button("打開韭菜紀錄（網頁版）") { openURL(Portfolio.webApp) }
                    if !model.holdings.isEmpty {
                        Button("貼上新的捷徑網址") { model.pasteFromClipboard() }
                    }
                } footer: {
                    Text("買賣之後，到網頁版「選單 → Apple Watch 捷徑」按「傳到 iPhone App」，這裡、小工具和手錶就會更新持股。")
                }
            }
            .navigationTitle("韭菜紀錄")
            .refreshable { await model.refresh() }
        }
        .task { await model.refresh() }
        .onChange(of: phase) { _, p in
            if p == .active { model.startTimer(); Task { await model.refresh() } } else { model.stopTimer() }
        }
        .onAppear { model.startTimer() }
        .onChange(of: phase) { _, p in if p == .background { live.scheduleBackground() } }
    }

    private var setupSection: some View {
        Section {
            VStack(alignment: .leading, spacing: 10) {
                Text("還沒有持股資料").font(.headline)
                Text("1. 用 Safari 打開韭菜紀錄網頁版並登入\n2. 選單 → Apple Watch 捷徑\n3. 按「傳到 iPhone App」\n\n或是在那頁按「複製網址」，再回來按下面的按鈕。")
                    .font(.subheadline).foregroundStyle(.secondary)
                Button("貼上捷徑網址") { model.pasteFromClipboard() }
                    .buttonStyle(.borderedProminent)
            }
            .padding(.vertical, 6)
        }
    }

    private func header(_ s: Summary) -> some View {
        VStack(alignment: .leading, spacing: 10) {
            Text(s.live ? "盤中即時 \(String(s.t.prefix(5)))" : s.when).font(.caption).foregroundStyle(.secondary)
            Text(Fmt.int(s.mv)).font(.system(size: 40, weight: .bold, design: .rounded)).monospacedDigit()
                .contentTransition(.numericText(value: s.mv))
                .animation(.easeOut(duration: 0.6), value: s.mv)
            HStack(alignment: .top) {
                stat("今日損益", s.day, s.dayR)
                Spacer()
                stat("未實現損益", s.pl, s.plR)
            }
        }
        .padding(.vertical, 6)
    }

    private func stat(_ t: String, _ v: Double, _ r: Double) -> some View {
        VStack(alignment: .leading, spacing: 2) {
            Text(t).font(.caption).foregroundStyle(.secondary)
            Text(Fmt.signed(v)).font(.title3.bold()).monospacedDigit().foregroundStyle(Color.trend(v))
                .contentTransition(.numericText(value: v))
                .animation(.easeOut(duration: 0.6), value: v)
            Text(Fmt.pct(r)).font(.caption).monospacedDigit().foregroundStyle(Color.trend(v))
        }
    }

    private func row(_ i: Summary.Item) -> some View {
        HStack {
            VStack(alignment: .leading, spacing: 2) {
                Text(i.n).font(.body.weight(.semibold))
                Text("\(i.c) · \(Fmt.int(i.u)) 股").font(.caption).foregroundStyle(.secondary)
            }
            Spacer()
            VStack(alignment: .trailing, spacing: 2) {
                Text(Fmt.price(i.p)).monospacedDigit()
                Text(Fmt.pct(i.r)).font(.caption).monospacedDigit().foregroundStyle(Color.trend(i.r))
            }
            .contentTransition(.numericText(value: i.p))
            .animation(.easeOut(duration: 0.6), value: i.p)
        }
    }
}
