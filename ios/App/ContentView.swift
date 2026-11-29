import SwiftUI
import WebKit
import AuthenticationServices

// App 的主畫面就是韭菜紀錄網頁版（功能完全相同）；
// 網頁會把持股送過來，App 再提供給桌面小工具、Apple Watch 和動態島。
struct ContentView: View {
    @EnvironmentObject var model: PhoneModel
    @ObservedObject private var live = LiveManager.shared
    @Environment(\.scenePhase) private var phase

    var body: some View {
        WebAppView(model: model)
            .ignoresSafeArea()
            .background(Color.black)
            .task { await model.refresh() }
            .onAppear { model.startTimer() }
            .onChange(of: phase) { _, p in
                if p == .active { model.startTimer(); Task { await model.refresh() } }
                else { model.stopTimer() }
                if p == .background { live.scheduleBackground() }
            }
    }
}

struct WebAppView: UIViewRepresentable {
    let model: PhoneModel

    func makeCoordinator() -> Coordinator { Coordinator(model: model) }

    func makeUIView(context: Context) -> WKWebView {
        let cfg = WKWebViewConfiguration()
        cfg.websiteDataStore = .default()
        cfg.allowsInlineMediaPlayback = true
        let ucc = WKUserContentController()
        ucc.add(context.coordinator, name: "jiucai")
        cfg.userContentController = ucc
        let wv = WKWebView(frame: .zero, configuration: cfg)
        wv.isOpaque = false
        wv.backgroundColor = UIColor(red: 0.06, green: 0.063, blue: 0.067, alpha: 1)
        wv.scrollView.backgroundColor = wv.backgroundColor
        wv.scrollView.contentInsetAdjustmentBehavior = .never
        wv.scrollView.bounces = false
        wv.allowsBackForwardNavigationGestures = false
        wv.navigationDelegate = context.coordinator
        wv.uiDelegate = context.coordinator
        if #available(iOS 16.4, *) { wv.isInspectable = true }
        context.coordinator.webView = wv
        model.web = context.coordinator
        wv.load(URLRequest(url: Portfolio.webApp))
        return wv
    }

    func updateUIView(_ uiView: WKWebView, context: Context) {}

    @MainActor
    final class Coordinator: NSObject, WKScriptMessageHandler, WKNavigationDelegate, WKUIDelegate, ASWebAuthenticationPresentationContextProviding {
        let model: PhoneModel
        weak var webView: WKWebView?
        private var auth: ASWebAuthenticationSession?

        init(model: PhoneModel) { self.model = model }

        // 網頁送來的訊息
        func userContentController(_ ucc: WKUserContentController, didReceive message: WKScriptMessage) {
            guard let m = message.body as? [String: Any], let type = m["type"] as? String else { return }
            print("JIUCAI-MSG", type, (m["url"] as? String).map { String($0.prefix(60)) } ?? "")
            switch type {
            case "holdings":
                model.save(m["h"] as? String ?? "")
            case "live":
                let on = m["on"] as? Bool ?? false
                Task {
                    if on {
                        if model.summary == nil { await model.refresh() }
                        if let s = model.summary { LiveManager.shared.start(with: s) }
                        if !LiveManager.shared.running {
                            alert("沒辦法開啟即時動態。請到「設定 → 韭菜紀錄」確認「即時動態」有打開，並確定已有持股。")
                        }
                    } else {
                        LiveManager.shared.stop()
                    }
                    notifyLive()
                }
            case "auth":
                if let s = m["url"] as? String, let u = URL(string: s) { signIn(u) }
            case "share":
                if let name = m["name"] as? String, let b64 = m["b64"] as? String, let data = Data(base64Encoded: b64) { share(name: name, data: data) }
            default: break
            }
        }

        func notifyLive() {
            webView?.evaluateJavaScript("window.onNativeLive && onNativeLive(\(LiveManager.shared.running))", completionHandler: nil)
        }

        // Google 不允許在 App 內嵌網頁登入：用系統登入視窗，登入完網頁會跳回 jiucai://auth#access_token=…
        private func signIn(_ url: URL) {
            if auth != nil { return }   // 已經開著登入視窗（網頁可能同時要求好幾次）
            let s = ASWebAuthenticationSession(url: url, callbackURLScheme: "jiucai") { [weak self] cb, err in
                Task { @MainActor in
                    guard let self, let wv = self.webView else { return }
                    self.auth = nil
                    let msg = cb != nil ? "callback" : "error " + (err.map { String(describing: $0) } ?? "nil")
                    print("JIUCAI-AUTH", msg, cb?.fragment?.contains("access_token") ?? false, cb?.fragment?.contains("error") ?? false)
                    wv.evaluateJavaScript("window.zqLog && zqLog('native', " + Self.js(msg) + ")", completionHandler: nil)
                    if let e = err as? ASWebAuthenticationSessionError, e.code != .canceledLogin { self.alert("登入沒有完成：\(e.localizedDescription)") }
                    // 網址只差 # 後面時 WebKit 不會重新載入頁面，所以加上 ?t= 讓它一定重新載入
                    if let cb, let frag = cb.fragment, var c = URLComponents(url: Portfolio.webApp, resolvingAgainstBaseURL: false) {
                        c.queryItems = [URLQueryItem(name: "t", value: String(Int(Date().timeIntervalSince1970)))]
                        c.fragment = frag
                        if let u = c.url { wv.load(URLRequest(url: u)); return }
                    }
                    wv.reload()   // 取消登入：重新整理，網頁會再顯示登入按鈕
                }
            }
            s.presentationContextProvider = self
            s.prefersEphemeralWebBrowserSession = false
            auth = s
            if !s.start() {
                auth = nil
                alert("沒辦法打開 Google 登入視窗，請再按一次登入。")
                webView?.load(URLRequest(url: Portfolio.webApp))
            }
        }

        static func js(_ s: String) -> String {
            let d = try? JSONSerialization.data(withJSONObject: [s])
            let a = d.flatMap { String(data: $0, encoding: .utf8) } ?? "[\"\"]"
            return String(a.dropFirst().dropLast())
        }

        nonisolated func presentationAnchor(for session: ASWebAuthenticationSession) -> ASPresentationAnchor {
            MainActor.assumeIsolated { webView?.window ?? ASPresentationAnchor() }
        }

        private func share(name: String, data: Data) {
            let url = FileManager.default.temporaryDirectory.appendingPathComponent(name)
            do { try data.write(to: url, options: .atomic) } catch { alert("匯出失敗"); return }
            let vc = UIActivityViewController(activityItems: [url], applicationActivities: nil)
            vc.popoverPresentationController?.sourceView = webView
            top()?.present(vc, animated: true)
        }

        private func top() -> UIViewController? {
            var vc = webView?.window?.rootViewController
            while let p = vc?.presentedViewController { vc = p }
            return vc
        }

        private func alert(_ msg: String) {
            let a = UIAlertController(title: nil, message: msg, preferredStyle: .alert)
            a.addAction(UIAlertAction(title: "好", style: .default))
            top()?.present(a, animated: true)
        }

        // 只在韭菜紀錄網站裡瀏覽，其他連結（Google 試算表等）用 Safari 開
        func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction) async -> WKNavigationActionPolicy {
            guard let url = action.request.url else { return .cancel }
            let scheme = url.scheme ?? ""
            if scheme == "about" || scheme == "blob" || scheme == "data" { return .allow }
            if url.host == Portfolio.webApp.host || action.targetFrame?.isMainFrame == false { return .allow }
            if scheme == "jiucai" { model.receive(url); return .cancel }
            await UIApplication.shared.open(url)
            return .cancel
        }

        func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
            notifyLive()
            #if DEBUG
            debugTimer?.invalidate()
            var n = 0
            debugTimer = Timer.scheduledTimer(withTimeInterval: 4, repeats: true) { [weak self] t in
                n += 1; if n > 40 { t.invalidate() }
                Task { @MainActor in
                    let js = "(function(){var t=null;try{t=JSON.parse(localStorage.getItem('zqGTok')||'null')}catch(e){};return JSON.stringify({href:location.href.split('#')[0],hash:location.hash.slice(0,20),mode:typeof MODE!=='undefined'?MODE:'?',tok:t?Math.round((t.exp-Date.now())/60000):null,log:(typeof DIAG_LOG!=='undefined'?DIAG_LOG.slice(-10):[])})})()"
                    self?.webView?.evaluateJavaScript(js) { r, e in print("JIUCAI-DIAG", r ?? "nil", e.map { String(describing: $0) } ?? "") }
                }
            }
            #endif
        }
        private var debugTimer: Timer?

        // 網頁被系統回收時重新載入
        func webViewWebContentProcessDidTerminate(_ webView: WKWebView) { webView.reload() }

        // target=_blank 的連結
        func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration, for action: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
            if let url = action.request.url {
                if url.host == Portfolio.webApp.host { webView.load(action.request) } else { UIApplication.shared.open(url) }
            }
            return nil
        }

        // 網頁的 alert / confirm / prompt
        private func ask<T>(_ msg: String, field: String?? = nil, buttons: [(String, UIAlertAction.Style, (UIAlertController) -> T)], fallback: T) async -> T {
            guard let t = top() else { return fallback }
            return await withCheckedContinuation { (k: CheckedContinuation<T, Never>) in
                let a = UIAlertController(title: nil, message: msg, preferredStyle: .alert)
                if let f = field { a.addTextField { $0.text = f } }
                for (title, style, value) in buttons {
                    a.addAction(UIAlertAction(title: title, style: style) { _ in k.resume(returning: value(a)) })
                }
                t.present(a, animated: true)
            }
        }

        func webView(_ webView: WKWebView, runJavaScriptAlertPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo) async {
            await ask(message, buttons: [("好", .default, { _ in () })], fallback: ())
        }

        func webView(_ webView: WKWebView, runJavaScriptConfirmPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo) async -> Bool {
            await ask(message, buttons: [("取消", .cancel, { _ in false }), ("確定", .default, { _ in true })], fallback: false)
        }

        func webView(_ webView: WKWebView, runJavaScriptTextInputPanelWithPrompt prompt: String, defaultText: String?, initiatedByFrame frame: WKFrameInfo) async -> String? {
            await ask(prompt, field: .some(defaultText), buttons: [("取消", .cancel, { _ in nil }), ("確定", .default, { $0.textFields?.first?.text })], fallback: nil)
        }
    }
}
