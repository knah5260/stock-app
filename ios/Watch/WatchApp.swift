import SwiftUI
import WatchConnectivity
import WatchKit
import WidgetKit

@main
struct JiuCaiWatchApp: App {
    @StateObject private var model = WatchModel()
    var body: some Scene {
        WindowGroup { WatchView().environmentObject(model) }
    }
}

// 手錶 App：持股由 iPhone 傳過來，報價手錶自己抓
// 設定（帳戶、觸覺提醒）在手機的 App 設定裡調；帳戶也可以在手錶上臨時切換
@MainActor
final class WatchModel: NSObject, ObservableObject, WCSessionDelegate {
    struct Acct: Identifiable, Hashable { let id: String; let name: String; let h: String }

    @Published var summary: Summary? = Portfolio.cached
    @Published var holdings = Portfolio.holdings
    @Published var error: String?
    @Published var loading = false
    @Published var accts: [Acct] = []
    @Published var acct: String = UserDefaults.standard.string(forKey: "watchAcct") ?? ""   // 空字串 = 跟著手機
    @Published var phoneAcct = "*"
    private var alert: Double = UserDefaults.standard.double(forKey: "watchAlert")
    private var timer: Timer?

    override init() {
        super.init()
        if WCSession.isSupported() { WCSession.default.delegate = self; WCSession.default.activate() }
    }

    var acctName: String {
        let id = acct.isEmpty ? phoneAcct : acct
        return accts.first { $0.id == id }?.name ?? (id == "*" ? "全部帳戶" : "")
    }

    func refresh() async {
        if holdings.isEmpty { ask(); return }
        guard !loading else { return }
        loading = true
        defer { loading = false }
        do {
            let s = try await Portfolio.fetch(holdings)
            check(s)
            summary = s
            error = nil
            WidgetCenter.shared.reloadAllTimelines()
        } catch { self.error = "暫時抓不到報價" }
    }

    // App 開著時：盤中每 5 秒更新
    func startTimer() {
        timer?.invalidate()
        timer = Timer.scheduledTimer(withTimeInterval: 5, repeats: true) { [weak self] _ in
            Task { @MainActor in if Portfolio.isMarketHours() { await self?.refresh() } }
        }
    }
    func stopTimer() { timer?.invalidate(); timer = nil }

    // 觸覺提醒：某檔今天漲跌超過門檻，輕震一下（每檔每天每個方向一次）
    private func check(_ s: Summary) {
        guard alert > 0, Portfolio.isMarketHours() else { return }
        let day = Portfolio.taipeiDay()
        let d = UserDefaults.standard
        var done = Set(d.stringArray(forKey: "alerted-" + day) ?? [])
        var hit = false
        for i in s.items where abs(i.r) >= alert / 100 {
            let k = i.c + (i.r > 0 ? "+" : "-")
            if !done.contains(k) { done.insert(k); hit = true }
        }
        if hit {
            WKInterfaceDevice.current().play(.notification)
            d.set(Array(done), forKey: "alerted-" + day)
        }
    }

    func choose(_ id: String) {
        acct = id
        UserDefaults.standard.set(id, forKey: "watchAcct")
        applyAcct()
    }

    private func applyAcct() {
        let id = acct.isEmpty ? phoneAcct : acct
        if let a = accts.first(where: { $0.id == id }), !a.h.isEmpty, a.h != holdings { set(a.h) }
    }

    // 向 iPhone 要持股（剛安裝、還沒收到時）
    private func ask() {
        guard WCSession.default.activationState == .activated, WCSession.default.isReachable else {
            error = "請打開 iPhone 上的韭菜紀錄 App"; return
        }
        WCSession.default.sendMessage(["ask": true], replyHandler: { r in
            Task { @MainActor in self.apply(r) }
        }, errorHandler: nil)
    }

    private func set(_ h: String) {
        Portfolio.holdings = h
        holdings = h
        Task { await refresh() }
    }

    private func apply(_ ctx: [String: Any]) {
        if let a = ctx["alert"] as? Double { alert = a; UserDefaults.standard.set(a, forKey: "watchAlert") }
        if let sel = ctx["sel"] as? String { phoneAcct = sel }
        if let list = ctx["accts"] as? [[String: Any]] {
            accts = list.map { Acct(id: $0["id"] as? String ?? "", name: $0["name"] as? String ?? "", h: $0["h"] as? String ?? "") }
        }
        // 手錶有自己選帳戶時用自己選的，否則跟著手機
        if !acct.isEmpty, accts.contains(where: { $0.id == acct }) { applyAcct(); return }
        if let h = ctx["h"] as? String, !h.isEmpty, h != holdings { set(h) }
    }

    nonisolated func session(_ session: WCSession, activationDidCompleteWith state: WCSessionActivationState, error: Error?) {
        let ctx = session.receivedApplicationContext
        Task { @MainActor in
            if !ctx.isEmpty { self.apply(ctx) }
            if self.holdings.isEmpty { self.ask() }
        }
    }
    nonisolated func session(_ session: WCSession, didReceiveApplicationContext ctx: [String: Any]) {
        Task { @MainActor in self.apply(ctx) }
    }
}
