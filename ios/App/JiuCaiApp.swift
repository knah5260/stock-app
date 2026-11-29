import SwiftUI
import WidgetKit

@main
struct JiuCaiApp: App {
    @StateObject private var model = PhoneModel()

    init() { LiveManager.registerBackground() }

    var body: some Scene {
        WindowGroup {
            ContentView()
                .environmentObject(model)
                .onOpenURL { url in model.receive(url) }
                .preferredColorScheme(.dark)
        }
    }
}

@MainActor
final class PhoneModel: ObservableObject {
    @Published var summary: Summary? = Portfolio.cached
    @Published var holdings: String = Portfolio.holdings
    @Published var error: String?
    @Published var loading = false
    private var timer: Timer?
    weak var web: WebAppView.Coordinator?

    init() {
        WatchLink.shared.start()
        if !holdings.isEmpty { WatchLink.shared.send(holdings) }
    }

    // 網頁版按「傳到 iPhone App」會打開 jiucai://set?h=…
    func receive(_ url: URL) {
        if url.host == "open" || url.host == "auth" { Task { await refresh() }; return }   // 從小工具點進來
        guard let h = Portfolio.parseHoldings(from: url) else { error = "網址裡沒有持股資料"; return }
        save(h)
    }

    // 也可以貼上捷徑網址
    func pasteFromClipboard() {
        guard let s = UIPasteboard.general.string, let u = URL(string: s.trimmingCharacters(in: .whitespacesAndNewlines)),
              let h = Portfolio.parseHoldings(from: u) else { error = "剪貼簿裡沒有韭菜紀錄的捷徑網址"; return }
        save(h)
    }

    func save(_ h: String) {
        if h == holdings, summary != nil { return }
        Portfolio.holdings = h
        holdings = h
        error = nil
        WatchLink.shared.send(h)
        Task { await refresh() }
    }

    func refresh() async {
        guard !holdings.isEmpty, !loading else {
            if holdings.isEmpty { summary = nil; WidgetCenter.shared.reloadAllTimelines() }
            return
        }
        loading = true
        defer { loading = false }
        do {
            let s = try await Portfolio.fetch(holdings)
            summary = s
            error = nil
            WidgetCenter.shared.reloadAllTimelines()
            LiveManager.shared.update(with: s)
            LiveManager.shared.restoreIfNeeded(s)
            web?.notifyLive()
        } catch {
            self.error = "暫時抓不到報價"
        }
    }

    // App 開在畫面上時，盤中每 5 秒更新
    func startTimer() {
        timer?.invalidate()
        timer = Timer.scheduledTimer(withTimeInterval: 5, repeats: true) { [weak self] _ in
            guard Portfolio.isMarketHours() else { return }
            Task { @MainActor in await self?.refresh() }
        }
    }
    func stopTimer() { timer?.invalidate(); timer = nil }
}
