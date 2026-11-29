import SwiftUI
import WatchConnectivity

@main
struct JiuCaiWatchApp: App {
    @StateObject private var model = WatchModel()
    var body: some Scene {
        WindowGroup { WatchView().environmentObject(model) }
    }
}

@MainActor
final class WatchModel: NSObject, ObservableObject, WCSessionDelegate {
    @Published var summary: Summary? = Portfolio.cached
    @Published var holdings = Portfolio.holdings
    @Published var error: String?
    @Published var loading = false

    override init() {
        super.init()
        if WCSession.isSupported() { WCSession.default.delegate = self; WCSession.default.activate() }
    }

    func refresh() async {
        if holdings.isEmpty { ask() ; return }
        guard !loading else { return }
        loading = true
        defer { loading = false }
        do { summary = try await Portfolio.fetch(holdings); error = nil } catch { self.error = "暫時抓不到報價" }
    }

    // 向 iPhone 要持股（剛安裝、還沒收到時）
    private func ask() {
        guard WCSession.default.activationState == .activated, WCSession.default.isReachable else {
            error = "請打開 iPhone 上的韭菜紀錄 App"; return
        }
        WCSession.default.sendMessage(["ask": true], replyHandler: { r in
            if let h = r["h"] as? String, !h.isEmpty { Task { @MainActor in self.set(h) } }
        }, errorHandler: nil)
    }

    private func set(_ h: String) {
        Portfolio.holdings = h
        holdings = h
        Task { await refresh() }
    }

    nonisolated func session(_ session: WCSession, activationDidCompleteWith state: WCSessionActivationState, error: Error?) {
        let ctx = session.receivedApplicationContext
        Task { @MainActor in
            if let h = ctx["h"] as? String, !h.isEmpty, h != self.holdings { self.set(h) }
            else if self.holdings.isEmpty { self.ask() }
        }
    }
    nonisolated func session(_ session: WCSession, didReceiveApplicationContext ctx: [String: Any]) {
        Task { @MainActor in if let h = ctx["h"] as? String, !h.isEmpty { self.set(h) } }
    }
}
