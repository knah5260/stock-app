import Foundation
import WatchConnectivity

// 把持股參數傳給手錶（手錶自己抓報價）
final class WatchLink: NSObject, WCSessionDelegate {
    static let shared = WatchLink()
    private var pending: String?

    func start() {
        guard WCSession.isSupported() else { return }
        WCSession.default.delegate = self
        WCSession.default.activate()
    }

    func send(_ h: String) {
        guard WCSession.isSupported() else { return }
        let s = WCSession.default
        guard s.activationState == .activated else { pending = h; return }
        guard s.isPaired, s.isWatchAppInstalled else { return }
        try? s.updateApplicationContext(["h": h, "at": Date().timeIntervalSince1970])
    }

    func session(_ session: WCSession, activationDidCompleteWith state: WCSessionActivationState, error: Error?) {
        if state == .activated, let h = pending { pending = nil; send(h) }
    }
    func sessionDidBecomeInactive(_ session: WCSession) {}
    func sessionDidDeactivate(_ session: WCSession) { WCSession.default.activate() }

    // 手錶要資料時（例如剛安裝），把目前的持股傳過去
    func session(_ session: WCSession, didReceiveMessage message: [String: Any], replyHandler: @escaping ([String: Any]) -> Void) {
        replyHandler(["h": Portfolio.holdings])
    }
}
