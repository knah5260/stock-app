import SwiftUI
import WebKit
import AuthenticationServices
import CryptoKit
import Security

// App 的主畫面就是韭菜紀錄網頁版（功能完全相同）；
// 網頁會把持股送過來，App 再提供給桌面小工具、Apple Watch 和動態島。
struct ContentView: View {
    @EnvironmentObject var model: PhoneModel
    @ObservedObject private var live = LiveManager.shared
    @Environment(\.scenePhase) private var phase
    @ObservedObject private var tabs = NativeTabs.shared

    // 選中分頁的顏色：盤中（週一到週五 9:00–13:30）跟著當下的今日損益，賺紅、賠綠；
    // 非開盤時間、持平或還沒有資料時是淡藍色
    static func marketOpen(_ now: Date = Date()) -> Bool {
        var cal = Calendar(identifier: .gregorian)
        cal.timeZone = TimeZone(identifier: "Asia/Taipei")!
        let wd = cal.component(.weekday, from: now)
        if wd == 1 || wd == 7 { return false }
        let m = cal.component(.hour, from: now) * 60 + cal.component(.minute, from: now)
        return m >= 9 * 60 && m < 13 * 60 + 30
    }
    static func trendTint(_ s: Summary?) -> UIColor {
        let blue = UIColor(red: 125 / 255, green: 182 / 255, blue: 249 / 255, alpha: 1)
        guard marketOpen(), let d = s?.day, d != 0 else { return blue }
        return d > 0 ? UIColor(red: 1, green: 0.231, blue: 0.188, alpha: 1) : UIColor(red: 0.188, green: 0.757, blue: 0.345, alpha: 1)
    }

    var body: some View {
        GeometryReader { geo in
        ZStack(alignment: .bottom) {
            WebAppView(model: model)
                .ignoresSafeArea()
            // 系統原生的分頁列（iOS 26 起是液態玻璃），取代網頁畫的那條；
            // 往下移到和原本網頁分頁列一樣的高度（離螢幕底約 20 點）
            if tabs.ready && tabs.visible {
                // 每分鐘重算一次顏色（開盤、收盤那一刻會自己換）
                TimelineView(.periodic(from: .now, by: 60)) { _ in
                    NativeTabBar(tabs: tabs, tint: Self.trendTint(model.summary)) { v in model.web?.selectTab(v) }
                }
                    .fixedSize(horizontal: false, vertical: true)
                    .offset(y: max(0, geo.safeAreaInsets.bottom - 5))
                    .transition(.move(edge: .bottom).combined(with: .opacity))
            }
        }
        }
            .animation(.smooth(duration: 0.35), value: tabs.visible)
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

// 分頁列狀態：網頁告訴 App 現在在哪一頁、要不要顯示分頁列（打開全螢幕頁面時藏起來）
@MainActor
final class NativeTabs: ObservableObject {
    static let shared = NativeTabs()
    @Published var sel = "overview"
    @Published var visible = true
    @Published var ready = false      // 網頁說它支援原生分頁列以後才顯示
    @Published var items: [String] = ["overview", "holdings", "watch", "calendar", "trade"]
}

struct NativeTabBar: UIViewRepresentable {
    @ObservedObject var tabs: NativeTabs
    let tint: UIColor
    let onSelect: (String) -> Void
    static let meta: [String: (String, String)] = [
        "overview": ("總覽", "chart.line.uptrend.xyaxis"),
        "holdings": ("持股", "briefcase"),
        "watch": ("看盤", "chart.bar.xaxis"),
        "calendar": ("日曆", "calendar"),
        "trade": ("交易", "plus.circle"),
    ]
    func makeCoordinator() -> Coord { Coord(self) }
    func makeUIView(context: Context) -> UITabBar {
        let bar = UITabBar()
        bar.delegate = context.coordinator
        bar.tintColor = tint
        bar.overrideUserInterfaceStyle = .dark
        setItems(bar)
        return bar
    }
    func updateUIView(_ bar: UITabBar, context: Context) {
        context.coordinator.parent = self
        if bar.tintColor != tint { bar.tintColor = tint }
        if (bar.items ?? []).map({ $0.accessibilityIdentifier ?? "" }) != tabs.items { setItems(bar) }
        if let it = bar.items?.first(where: { $0.accessibilityIdentifier == tabs.sel }), bar.selectedItem !== it { bar.selectedItem = it }
    }
    private func setItems(_ bar: UITabBar) {
        bar.items = tabs.items.enumerated().map { i, k in
            let m = Self.meta[k] ?? (k, "circle")
            let it = UITabBarItem(title: m.0, image: UIImage(systemName: m.1), tag: i)
            it.accessibilityIdentifier = k
            return it
        }
        bar.selectedItem = bar.items?.first(where: { $0.accessibilityIdentifier == tabs.sel })
    }
    final class Coord: NSObject, UITabBarDelegate {
        var parent: NativeTabBar
        init(_ p: NativeTabBar) { parent = p }
        func tabBar(_ tabBar: UITabBar, didSelect item: UITabBarItem) {
            guard let k = item.accessibilityIdentifier else { return }
            MainActor.assumeIsolated { parent.tabs.sel = k }
            parent.onSelect(k)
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
        // 告訴網頁：這個 App 會畫原生分頁列，網頁的分頁列可以藏起來
        ucc.addUserScript(WKUserScript(source: "window.ZQ_NATIVE_TABBAR = 1; window.ZQ_NATIVE_GLASSBTN = 1; window.ZQ_NATIVE_V = 4;", injectionTime: .atDocumentStart, forMainFrameOnly: true))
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
        LiveManager.shared.onChange = { [weak c = context.coordinator] in c?.notifyLive() }
        model.web = context.coordinator
        // 錄演示影片：用 -zqTour 啟動時，開示範資料並自動走一遍各頁
        var start = Portfolio.webApp
        // 自我檢查用（只在模擬器、用 -zqWeb 網址啟動時）：載入 Mac 上還沒上架的版本
        let args = ProcessInfo.processInfo.arguments
        if let i = args.firstIndex(of: "-zqWeb"), i + 1 < args.count, let u = URL(string: args[i + 1]) { start = u }
        else if ProcessInfo.processInfo.arguments.contains("-zqTour"), var c = URLComponents(url: start, resolvingAgainstBaseURL: false) {
            c.queryItems = [URLQueryItem(name: "demo", value: "1"), URLQueryItem(name: "tour", value: "1")]
            start = c.url ?? start
        }
        wv.load(URLRequest(url: start))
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
            case "tab":
                let v = m["v"] as? String, items = m["items"] as? [String]
                MainActor.assumeIsolated {
                    if let v { NativeTabs.shared.sel = v }
                    if let items, !items.isEmpty { NativeTabs.shared.items = items }
                    NativeTabs.shared.ready = true
                }
            case "tabbar":
                let show = (m["show"] as? Bool) ?? true
                MainActor.assumeIsolated { NativeTabs.shared.visible = show }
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
            case "liveStyle":
                UserDefaults.standard.set(m["watch"] as? String, forKey: "liveWatch")
                LiveManager.shared.setStyle(island: m["island"] as? String, lock: m["lock"] as? String)
            case "watch":
                // 各帳戶持股（手錶上可以切換）、觸覺提醒門檻
                var e: [String: Any] = [:]
                if let a = m["accts"] as? [[String: Any]] { e["accts"] = a.map { ["id": $0["id"] as? String ?? "", "name": $0["name"] as? String ?? "", "h": $0["h"] as? String ?? ""] } }
                e["sel"] = m["sel"] as? String ?? "*"
                e["alert"] = m["alert"] as? Double ?? 0
                WatchLink.shared.setExtra(e)
            case "auth":
                if let s = m["url"] as? String, let u = URL(string: s) { signIn(u) }
            case "token":
                // 網頁的通行證過期：用存在鑰匙圈的長期權杖換新的，不用跳登入視窗
                Task {
                    do {
                        let t = try await GoogleAuth.refresh()
                        webView?.evaluateJavaScript("window.zqNativeTok && zqNativeTok({t:" + Self.js(t.token) + ",e:\(t.expires)})", completionHandler: nil)
                    } catch {
                        webView?.evaluateJavaScript("window.zqNativeTok && zqNativeTok({error:" + Self.js(String(describing: error)) + "})", completionHandler: nil)
                    }
                }
            case "signout":
                GoogleAuth.signOut()
            case "pdf":
                makePDF(name: (m["name"] as? String) ?? "韭菜紀錄報表.pdf")
            case "share":
                if let name = m["name"] as? String, let b64 = m["b64"] as? String, let data = Data(base64Encoded: b64) { share(name: name, data: data) }
            case "segs":
                // 網頁的分段按鈕改用系統原生 UISegmentedControl（液態玻璃）
                let items = (m["items"] as? [[String: Any]]) ?? []
                let dark = (m["dark"] as? Bool) ?? true
                let out = m["out"] as? [String: Any], anims = m["anims"] as? [[String: Any]]
                MainActor.assumeIsolated {
                    let ids = segs.apply(items, anims: anims, out: out, tint: ContentView.trendTint(model.summary), dark: dark)
                    let list = "[" + ids.map { Self.js($0) }.joined(separator: ",") + "]"
                    webView?.evaluateJavaScript("window.zqSegAck && zqSegAck(" + list + ")", completionHandler: nil)
                }
            case "segAnim":
                // 手指拖動返回、撥面板：整層原生按鈕跟著手指
                let anims = (m["anims"] as? [[String: Any]]) ?? []
                MainActor.assumeIsolated { segs.groupAnims(anims) }
            case "segDbg":
                MainActor.assumeIsolated {
                    webView?.evaluateJavaScript("window.zqSegDbg && zqSegDbg(" + segs.debugInfo() + ")", completionHandler: nil)
                }
            default: break
            }
        }

        lazy var segs: SegHost = {
            let h = SegHost()
            h.web = self.webView
            h.onTap = { [weak self] id, i in
                self?.webView?.evaluateJavaScript("window.zqSegTap && zqSegTap(" + Self.js(id) + ",\(i))", completionHandler: nil)
            }
            return h
        }()

        func selectTab(_ v: String) {
            webView?.evaluateJavaScript("window.zqNativeTab && zqNativeTab(" + Self.js(v) + ")", completionHandler: nil)
        }

        func notifyLive() {
            let m = LiveManager.shared
            webView?.evaluateJavaScript("window.onNativeLive && onNativeLive(\(m.running), " + Self.js(m.status) + ")", completionHandler: nil)
        }

        // Google 登入：用 iOS 專用的登入憑證（PKCE），拿到長期權杖存在鑰匙圈，之後自動換新，直到登出
        // 網頁送來的網址只拿 state／prompt／login_hint，登入完把通行證用網頁原本的格式帶回去
        private func signIn(_ url: URL) {
            if auth != nil || signing { return }   // 已經在登入（網頁可能同時要求好幾次）
            let q = URLComponents(url: url, resolvingAgainstBaseURL: false)?.queryItems ?? []
            let state = q.first { $0.name == "state" }?.value ?? ""
            let prompt = q.first { $0.name == "prompt" }?.value ?? ""
            let hint = q.first { $0.name == "login_hint" }?.value
            signing = true
            Task {
                defer { signing = false }
                var tok: GoogleAuth.Token?
                if !prompt.contains("select_account") { tok = try? await GoogleAuth.refresh() }
                if tok == nil && prompt != "none" || tok == nil && !GoogleAuth.hasRefresh {
                    do { tok = try await interactive(select: prompt.contains("select_account"), hint: hint) }
                    catch {
                        if let e = error as? ASWebAuthenticationSessionError, e.code == .canceledLogin {} else { alert("登入沒有完成：\(error.localizedDescription)") }
                    }
                }
                guard let wv = webView else { return }
                var frag = "state=" + state
                if let t = tok { frag += "&access_token=" + t.token + "&expires_in=\(t.expires)&token_type=Bearer" }
                else if prompt == "none" { frag += "&error=interaction_required" }
                else { wv.reload(); return }   // 取消登入：重新整理，網頁會再顯示登入按鈕
                // 網址只差 # 後面時 WebKit 不會重新載入頁面，所以加上 ?t= 讓它一定重新載入
                if var c = URLComponents(url: Portfolio.webApp, resolvingAgainstBaseURL: false) {
                    c.queryItems = [URLQueryItem(name: "t", value: String(Int(Date().timeIntervalSince1970)))]
                    c.fragment = frag
                    if let u = c.url { wv.load(URLRequest(url: u)) }
                }
            }
        }
        private var signing = false

        private func interactive(select: Bool, hint: String?) async throws -> GoogleAuth.Token {
            let verifier = GoogleAuth.randomString(64)
            let url = GoogleAuth.authURL(challenge: GoogleAuth.challenge(verifier), select: select, hint: hint)
            let cb: URL = try await withCheckedThrowingContinuation { k in
                let s = ASWebAuthenticationSession(url: url, callbackURLScheme: GoogleAuth.scheme) { [weak self] cb, err in
                    Task { @MainActor in self?.auth = nil }
                    if let cb { k.resume(returning: cb) } else { k.resume(throwing: err ?? URLError(.cancelled)) }
                }
                s.presentationContextProvider = self
                s.prefersEphemeralWebBrowserSession = false
                auth = s
                if !s.start() { auth = nil; k.resume(throwing: URLError(.cannotLoadFromNetwork)) }
            }
            let items = URLComponents(url: cb, resolvingAgainstBaseURL: false)?.queryItems ?? []
            guard let code = items.first(where: { $0.name == "code" })?.value else {
                throw NSError(domain: "JiuCai", code: 1, userInfo: [NSLocalizedDescriptionKey: items.first { $0.name == "error" }?.value ?? "沒有拿到授權碼"])
            }
            return try await GoogleAuth.exchange(code: code, verifier: verifier)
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

        // 年度報表存成 PDF：WKWebView 不支援 window.print()，改用列印版面（@media print）排成 A4 PDF 後分享
        private func makePDF(name: String) {
            guard let wv = webView else { return }
            let r = UIPrintPageRenderer()
            r.addPrintFormatter(wv.viewPrintFormatter(), startingAtPageAt: 0)
            let paper = CGRect(x: 0, y: 0, width: 595.2, height: 841.8)
            r.setValue(paper, forKey: "paperRect")
            r.setValue(paper.insetBy(dx: 30, dy: 36), forKey: "printableRect")
            let data = NSMutableData()
            UIGraphicsBeginPDFContextToData(data, paper, nil)
            r.prepare(forDrawingPages: NSRange(location: 0, length: r.numberOfPages))
            let bounds = UIGraphicsGetPDFContextBounds()
            for i in 0..<r.numberOfPages { UIGraphicsBeginPDFPage(); r.drawPage(at: i, in: bounds) }
            UIGraphicsEndPDFContext()
            if data.length == 0 || r.numberOfPages == 0 { alert("PDF 產生失敗，請再試一次"); return }
            share(name: name, data: data as Data)
        }

        // 資產目標進度條要用手機傾斜角度（網頁的 DeviceOrientation）：自己的網頁直接允許，不另外跳權限
        func webView(_ webView: WKWebView, requestDeviceOrientationAndMotionPermissionFor origin: WKSecurityOrigin, initiatedByFrame frame: WKFrameInfo) async -> WKPermissionDecision {
            origin.host.hasSuffix("github.io") ? .grant : .prompt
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
            if url.host == Portfolio.webApp.host || url.host == "localhost" || action.targetFrame?.isMainFrame == false { return .allow }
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

// ---------- Google 登入（iOS 專用憑證，長期權杖存在鑰匙圈）----------
enum GoogleAuth {
    static let clientID = "853599421618-hua10m9mhvarkqbn2krdopjf4lidpjue.apps.googleusercontent.com"
    static let scheme = "com.googleusercontent.apps.853599421618-hua10m9mhvarkqbn2krdopjf4lidpjue"
    static var redirect: String { scheme + ":/oauth2redirect" }
    static let scopes = "https://www.googleapis.com/auth/drive.file openid email profile"
    struct Token { let token: String; let expires: Int }

    static func randomString(_ n: Int) -> String {
        var b = [UInt8](repeating: 0, count: n)
        _ = SecRandomCopyBytes(kSecRandomDefault, n, &b)
        return b64url(Data(b))
    }
    static func b64url(_ d: Data) -> String {
        d.base64EncodedString().replacingOccurrences(of: "+", with: "-").replacingOccurrences(of: "/", with: "_").replacingOccurrences(of: "=", with: "")
    }
    static func challenge(_ v: String) -> String { b64url(Data(SHA256.hash(data: Data(v.utf8)))) }

    static func authURL(challenge: String, select: Bool, hint: String?) -> URL {
        var c = URLComponents(string: "https://accounts.google.com/o/oauth2/v2/auth")!
        var q = [URLQueryItem(name: "client_id", value: clientID), URLQueryItem(name: "redirect_uri", value: redirect),
                 URLQueryItem(name: "response_type", value: "code"), URLQueryItem(name: "scope", value: scopes),
                 URLQueryItem(name: "code_challenge", value: challenge), URLQueryItem(name: "code_challenge_method", value: "S256")]
        if select { q.append(URLQueryItem(name: "prompt", value: "select_account consent")) }
        if let hint, !hint.isEmpty, !select { q.append(URLQueryItem(name: "login_hint", value: hint)) }
        c.queryItems = q
        return c.url!
    }

    private static func post(_ fields: [String: String]) async throws -> [String: Any] {
        var r = URLRequest(url: URL(string: "https://oauth2.googleapis.com/token")!)
        r.httpMethod = "POST"
        r.setValue("application/x-www-form-urlencoded", forHTTPHeaderField: "Content-Type")
        var c = URLComponents(); c.queryItems = fields.map { URLQueryItem(name: $0.key, value: $0.value) }
        r.httpBody = c.percentEncodedQuery?.replacingOccurrences(of: "+", with: "%2B").data(using: .utf8)
        let (d, resp) = try await URLSession.shared.data(for: r)
        let j = (try? JSONSerialization.jsonObject(with: d)) as? [String: Any] ?? [:]
        if (resp as? HTTPURLResponse)?.statusCode != 200 {
            let e = j["error"] as? String ?? "HTTP error"
            if e == "invalid_grant" { signOut() }   // 長期權杖被撤銷或失效：清掉，下次重新登入
            throw NSError(domain: "JiuCai", code: 2, userInfo: [NSLocalizedDescriptionKey: e])
        }
        return j
    }

    static func exchange(code: String, verifier: String) async throws -> Token {
        let j = try await post(["code": code, "client_id": clientID, "redirect_uri": redirect, "grant_type": "authorization_code", "code_verifier": verifier])
        if let r = j["refresh_token"] as? String { keychain(set: r) }
        guard let t = j["access_token"] as? String else { throw URLError(.badServerResponse) }
        return Token(token: t, expires: j["expires_in"] as? Int ?? 3600)
    }

    static func refresh() async throws -> Token {
        guard let r = keychain() else { throw NSError(domain: "JiuCai", code: 3, userInfo: [NSLocalizedDescriptionKey: "need_login"]) }
        let j = try await post(["refresh_token": r, "client_id": clientID, "grant_type": "refresh_token"])
        guard let t = j["access_token"] as? String else { throw URLError(.badServerResponse) }
        return Token(token: t, expires: j["expires_in"] as? Int ?? 3600)
    }

    static var hasRefresh: Bool { keychain() != nil }
    static func signOut() { keychain(set: nil) }

    private static let kc: [String: Any] = [kSecClass as String: kSecClassGenericPassword, kSecAttrService as String: "com.wuhank.jiucai.google", kSecAttrAccount as String: "refresh"]
    private static func keychain() -> String? {
        var q = kc; q[kSecReturnData as String] = true; q[kSecMatchLimit as String] = kSecMatchLimitOne
        var out: AnyObject?
        guard SecItemCopyMatching(q as CFDictionary, &out) == errSecSuccess, let d = out as? Data else { return nil }
        return String(data: d, encoding: .utf8)
    }
    private static func keychain(set v: String?) {
        SecItemDelete(kc as CFDictionary)
        guard let v else { return }
        var q = kc; q[kSecValueData as String] = Data(v.utf8); q[kSecAttrAccessible as String] = kSecAttrAccessibleAfterFirstUnlock
        SecItemAdd(q as CFDictionary, nil)
    }
}

#Preview("App 主畫面") {
    ContentView().environmentObject(PhoneModel())
}


// MARK: - 原生分段按鈕
// 網頁告訴 App 每一組分段按鈕的位置、文字、選中哪一個；App 用 UISegmentedControl 畫。
// 按鈕放在網頁上面獨立的一層（跟原生分頁列一樣，液態玻璃才畫得正確），
// 用原生捲動視圖的 contentOffset 即時跟著捲動，同一個畫格就到位，不會延遲。
private final class PassThroughView: UIView {
    override func hitTest(_ point: CGPoint, with event: UIEvent?) -> UIView? {
        let v = super.hitTest(point, with: event)
        return v === self ? nil : v
    }
}

@MainActor
final class SegHost {
    weak var web: WKWebView?
    var onTap: (@MainActor (String, Int) -> Void)?
    // 每個原生按鈕放在它所屬的那一層：v＝一般畫面、q＝底下那一頁、u＝返回時露出的上一步、p＝全螢幕頁面、d＝側邊欄、s＝底部面板。
    // 換頁、開關面板時整層一起移動、並且只在「沒被蓋住的那一塊」顯示（跟 iOS 一樣被上面那頁蓋住，而不是浮在上面或閃掉）
    private struct Entry { let c: UIView; weak var sv: UIScrollView?; var r: CGRect; var labels: [String]; var attrKey: String; var tapAt: Date; var grp: String = "v"; var a: CGFloat = 1; var hideTok: Int = 0 }
    private var entries: [String: Entry] = [:]
    private var watch: [ObjectIdentifier: NSKeyValueObservation] = [:]
    private var groups: [String: PassThroughView] = [:]
    private var tok = 0
    private var running: [ObjectIdentifier: UIViewPropertyAnimator] = [:]
    private static let order = ["v", "q", "u", "p", "d", "s"]
    private lazy var layer: PassThroughView = {
        let v = PassThroughView()
        v.backgroundColor = .clear
        v.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        return v
    }()

    private static func rect(_ v: Any?) -> CGRect? {
        guard let a = v as? [Any], a.count == 4 else { return nil }
        let n = a.map { ($0 as? NSNumber)?.doubleValue ?? 0 }
        return CGRect(x: n[0], y: n[1], width: n[2], height: n[3])
    }
    private static func num(_ v: Any?) -> CGFloat { CGFloat((v as? NSNumber)?.doubleValue ?? 0) }
    private static func nums(_ v: Any?) -> [CGFloat] { ((v as? [Any]) ?? []).map { CGFloat(($0 as? NSNumber)?.doubleValue ?? 0) } }
    private static func tr(_ a: [CGFloat]) -> CGAffineTransform? { a.count >= 2 ? CGAffineTransform(translationX: a[0], y: a[1]) : nil }

    private func group(_ g: String) -> PassThroughView {
        if let v = groups[g] { return v }
        let v = PassThroughView()
        v.backgroundColor = .clear
        v.frame = layer.bounds
        v.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        groups[g] = v
        // 照固定順序疊：後面的蓋在前面上
        let idx = Self.order.firstIndex(of: g) ?? 0
        var above: UIView? = nil
        for k in Self.order[..<idx].reversed() { if let o = groups[k], o.superview === layer { above = o; break } }
        if let above { layer.insertSubview(v, aboveSubview: above) } else { layer.insertSubview(v, at: 0) }
        return v
    }
    private func reset(_ c: UIView) { stopRunning(c); c.layer.removeAllAnimations(); c.mask?.layer.removeAllAnimations(); c.transform = .identity; c.mask = nil }
    private func maskView(_ c: UIView) -> UIView {
        if let m = c.mask { return m }
        let m = UIView(); m.backgroundColor = .black; m.frame = c.bounds; c.mask = m; return m
    }
    // 跟網頁同一條曲線（iOS 推頁、面板用的那種：一開始快、慢慢停）
    @discardableResult
    private func run(_ dur: Double, _ delay: Double, views: [UIView], ts: [CGAffineTransform], masks: [(UIView, CGRect)], alphas: [(UIView, CGFloat)], done: [UIView] = []) -> UIViewPropertyAnimator {
        let p = UIViewPropertyAnimator(duration: max(0.01, dur), controlPoint1: CGPoint(x: 0.32, y: 0.72), controlPoint2: CGPoint(x: 0, y: 1)) {
            for (i, v) in views.enumerated() { v.transform = ts[i] }
            for (m, f) in masks { m.frame = f }
            for (v, a) in alphas { v.alpha = a }
        }
        if !done.isEmpty { p.addCompletion { _ in for v in done { v.removeFromSuperview() } } }
        p.startAnimation(afterDelay: max(0, delay))
        return p
    }
    // 同一層上一個動作還沒跑完：停在當下的位置，從那裡接著動（不會兩個動作搶同一層）
    private func isRunning(_ c: UIView) -> Bool { running[ObjectIdentifier(c)]?.state == .active }
    private func stopRunning(_ c: UIView) {
        if let p = running.removeValue(forKey: ObjectIdentifier(c)), p.state == .active { p.stopAnimation(true) }
    }
    // 一層的動作：t0→t1 位移、c0→c1 可見範圍（螢幕座標）；d＝0 就直接設定（手指拖動時）
    private func animate(_ c: UIView, _ spec: [String: Any]) {
        stopRunning(c)
        let T0 = Self.tr(Self.nums(spec["t0"])) ?? c.transform
        let T1 = Self.tr(Self.nums(spec["t1"])) ?? T0
        let c0 = Self.rect(spec["c0"]), c1 = Self.rect(spec["c1"])
        let d = Double(Self.num(spec["d"])), w = Double(Self.num(spec["w"]))
        c.transform = T0
        var masks: [(UIView, CGRect)] = []
        if c0 != nil || c1 != nil {
            let m = maskView(c)
            if let c0 { m.frame = c0.offsetBy(dx: -T0.tx, dy: -T0.ty) }
            let s1 = c1 ?? m.frame.offsetBy(dx: T0.tx, dy: T0.ty)
            masks.append((m, s1.offsetBy(dx: -T1.tx, dy: -T1.ty)))
        }
        if d <= 0 { c.transform = T1; for (m, f) in masks { m.frame = f } }
        else { running[ObjectIdentifier(c)] = run(d, w, views: [c], ts: [T1], masks: masks, alphas: []) }
    }
    func groupAnims(_ anims: [[String: Any]]) {
        for a in anims { if let g = a["g"] as? String { animate(group(g), a) } }
    }

    private func scrollViews(in v: UIView, into out: inout [UIScrollView]) {
        for s in v.subviews where s !== layer {
            if let sv = s as? UIScrollView, !(s is UITextView) { out.append(sv) }
            scrollViews(in: s, into: &out)
        }
    }
    private func setFrame(_ v: UIView, _ f: CGRect) {
        let b = CGRect(origin: .zero, size: f.size), c = CGPoint(x: f.midX, y: f.midY)
        if v.bounds != b { v.bounds = b }
        if v.center != c { v.center = c }
    }
    private func place(_ e: Entry) {
        if let sv = e.sv {
            guard sv.window != nil else { e.c.isHidden = true; return }
            // 捲動區的位置（不含網頁正在做的位移動畫）：用它在網頁裡的位置，加上原生捲動量
            let o = sv.convert(e.r.origin, to: layer)
            let f = CGRect(origin: o, size: e.r.size)
            setFrame(e.c, f)
            let vis = sv.convert(sv.bounds, to: layer)
            e.c.isHidden = !vis.intersects(f)
        } else { setFrame(e.c, e.r); e.c.isHidden = false }
    }
    private func follow(_ sv: UIScrollView) {
        let k = ObjectIdentifier(sv)
        if watch[k] != nil { return }
        watch[k] = sv.observe(\.contentOffset, options: [.new]) { [weak self, weak sv] _, _ in
            MainActor.assumeIsolated {
                guard let self, let sv else { return }
                for e in self.entries.values where e.sv === sv { self.place(e) }
            }
        }
    }

    // 自我檢查用：每個原生按鈕現在畫在哪（網頁座標）
    func debugInfo() -> String {
        var parts: [String] = []
        for (id, e) in entries {
            let f = e.c.convert(e.c.bounds, to: layer)
            let a = e.c.layer.presentation()?.opacity ?? Float(e.c.alpha)
            parts.append("\"\(id)\":[\(Int(f.minX)),\(Int(f.minY)),\(Int(f.width)),\(Int(f.height)),\(String(format: "%.2f", a)),\(e.c.isHidden ? 1 : 0),\(e.sv != nil ? 1 : 0),\"\(e.grp)\"]")
        }
        return "{" + parts.joined(separator: ",") + "}"
    }

    func apply(_ items: [[String: Any]], anims: [[String: Any]]?, out: [String: Any]?, tint: UIColor, dark: Bool) -> [String] {
        guard let wv = web else { return [] }
        if layer.superview !== wv { layer.frame = wv.bounds; wv.addSubview(layer) } else { wv.bringSubviewToFront(layer) }
        var all: [UIScrollView] = []
        scrollViews(in: wv.scrollView, into: &all)
        var seen = Set<String>(), placed: [String] = []
        let now = Date()
        let animated = Set((anims ?? []).compactMap { $0["g"] as? String })
        let maxD = (anims ?? []).map { Double(Self.num($0["d"]) + Self.num($0["w"])) }.max() ?? 0
        // 這次沒有要動、也沒有正在動的層：回到原位、不裁切（正在動的讓它跑完）
        for (g, c) in groups where !animated.contains(g) && !isRunning(c) { reset(c) }
        for it in items {
            guard let id = it["id"] as? String, let labs = it["labels"] as? [String], !labs.isEmpty,
                  let v = Self.rect(it["v"]) else { continue }
            var sv: UIScrollView? = nil, r = v
            if let sc = Self.rect(it["sc"]), let cr = Self.rect(it["r"]) {
                let sh = Self.num(it["sh"]), st = Self.num(it["st"])
                // 找網頁那塊捲動區對應的原生捲動視圖：位置、大小、內容高度、捲動量都要對得上
                let cands = all.filter { s in
                    guard s.window != nil, !s.isHidden else { return false }
                    let f = s.convert(s.bounds, to: wv)
                    return abs(f.minX - sc.minX) < 2 && abs(f.minY - sc.minY) < 2 && abs(f.width - sc.width) < 2 && abs(f.height - sc.height) < 2
                        && abs(s.contentSize.height - sh) < 6 && abs(s.contentOffset.y - st) < 4
                }
                if cands.count == 1 { sv = cands[0]; r = cr }
            }
            seen.insert(id)
            let target: CGFloat = it["a"] != nil ? Self.num(it["a"]) : (((it["hide"] as? Int) ?? 0) == 1 ? 0 : 1)
            let isBtn = (it["kind"] as? String) == "btn"
            let grp = (it["g"] as? String) ?? "v"
            var e: Entry
            var fresh = false
            if let old = entries[id], (isBtn ? old.c is UIButton : old.c is UISegmentedControl) {
                e = old; e.sv = sv; e.r = r
            } else {
                entries[id]?.c.removeFromSuperview()
                fresh = true
                let c: UIView
                if isBtn {
                    let b = UIButton(type: .system)
                    b.addAction(UIAction { [weak self] _ in self?.onTap?(id, 0) }, for: .touchUpInside)
                    c = b
                } else {
                    let sc = UISegmentedControl()
                    sc.addAction(UIAction { [weak self, weak sc] _ in
                        guard let self, let sc else { return }
                        self.entries[id]?.tapAt = Date()
                        self.onTap?(id, sc.selectedSegmentIndex)
                    }, for: .valueChanged)
                    c = sc
                }
                c.alpha = 0
                e = Entry(c: c, sv: sv, r: r, labels: [], attrKey: "", tapAt: .distantPast)
            }
            let gv = group(grp)
            if e.c.superview !== gv { gv.addSubview(e.c) }
            e.grp = grp
            if isBtn, let b = e.c as? UIButton {
                // 單顆按鈕：系統原生的液態玻璃按鈕（文字按鈕＝膠囊，圖示按鈕＝圓形；儲存類用醒目款）
                let sym = (it["sym"] as? String) ?? "", prom = ((it["prom"] as? Int) ?? 0) == 1
                let red = ((it["red"] as? Int) ?? 0) == 1, dis = ((it["dis"] as? Int) ?? 0) == 1
                let fs = max(12, min(18, Self.num(it["fs"]) > 0 ? Self.num(it["fs"]) : 15))
                let key = "\(labs)|\(sym)|\(prom)|\(red)|\(fs)|\(dark)"
                if e.attrKey != key {
                    var cfg: UIButton.Configuration = prom ? .filled() : .gray()
                    #if compiler(>=6.2)
                    if #available(iOS 26.0, *) { cfg = prom ? .prominentGlass() : .glass() }
                    #endif
                    cfg.cornerStyle = .capsule
                    if !sym.isEmpty {
                        cfg.image = UIImage(systemName: sym, withConfiguration: UIImage.SymbolConfiguration(pointSize: fs, weight: .semibold))
                        cfg.title = nil; cfg.attributedTitle = nil
                    } else {
                        var t = AttributedString(labs.first ?? ""); t.font = UIFont.systemFont(ofSize: fs, weight: prom ? .semibold : .medium)
                        cfg.attributedTitle = t; cfg.image = nil
                    }
                    if prom { b.tintColor = dark ? .white : .black; cfg.baseForegroundColor = dark ? .black : .white }
                    else { b.tintColor = nil; cfg.baseForegroundColor = red ? .systemRed : .label }
                    b.configuration = cfg
                    b.overrideUserInterfaceStyle = dark ? .dark : .light
                    e.attrKey = key; e.labels = labs
                }
                if b.isEnabled == dis { b.isEnabled = !dis }
            } else if let seg = e.c as? UISegmentedControl {
                let busy = now.timeIntervalSince(e.tapAt) < 0.8      // 剛點過：讓系統動畫跑完，不要去動它
                if e.labels != labs && !busy {
                    seg.removeAllSegments()
                    for (i, l) in labs.enumerated() { seg.insertSegment(withTitle: l, at: i, animated: false) }
                    e.labels = labs
                }
                let sel = (it["sel"] as? Int) ?? -1
                if !busy && seg.selectedSegmentIndex != sel {
                    let c = seg, sv2 = sel < 0 ? UISegmentedControl.noSegment : sel
                    if fresh || e.c.alpha == 0 { c.selectedSegmentIndex = sv2 }
                    else { UIView.animate(withDuration: 0.32, delay: 0, usingSpringWithDamping: 0.82, initialSpringVelocity: 0) { c.selectedSegmentIndex = sv2; c.layoutIfNeeded() } }
                }
                let fs = max(11, min(17, Self.num(it["fs"]) > 0 ? Self.num(it["fs"]) : 14))
                let key = "\(fs)|\(tint.description)|\(dark)"
                if e.attrKey != key && !busy {
                    seg.setTitleTextAttributes([.font: UIFont.systemFont(ofSize: fs, weight: .medium), .foregroundColor: UIColor.label], for: .normal)
                    seg.setTitleTextAttributes([.font: UIFont.systemFont(ofSize: fs, weight: .semibold), .foregroundColor: tint], for: .selected)
                    e.c.overrideUserInterfaceStyle = dark ? .dark : .light
                    // 靜置時選中的底跟導航列一樣是實心深色膠囊，不要毛玻璃；按下、滑動時系統照樣換成液態玻璃
                    seg.selectedSegmentTintColor = dark ? UIColor(red: 0.075, green: 0.078, blue: 0.086, alpha: 1) : UIColor.white
                    e.attrKey = key
                }
            }
            place(e)
            // 透明度：被蓋住（0）→ 有動畫就等動畫結束（反正被裁掉了），沒有就馬上；從 0 出現 → 馬上；變暗／變亮 → 跟著動畫
            e.a = target
            e.c.isUserInteractionEnabled = target > 0.5
            let cur = e.c.alpha
            if target == 0 {
                if cur > 0, let p = running[ObjectIdentifier(gv)], p.state == .active, !animated.contains(grp) {
                    // 這一層正在滑動（被蓋住的過程中）：等它動完再藏（反正被裁掉了）
                    tok += 1; e.hideTok = tok
                    let t = tok, c = e.c
                    p.addCompletion { [weak self] _ in
                        MainActor.assumeIsolated { if let x = self?.entries[id], x.hideTok == t, x.a == 0 { c.alpha = 0 } }
                    }
                } else if cur > 0 && !animated.isEmpty && animated.contains(grp) {
                    tok += 1; e.hideTok = tok
                    let t = tok, c = e.c
                    DispatchQueue.main.asyncAfter(deadline: .now() + maxD) { [weak self] in
                        MainActor.assumeIsolated { if let x = self?.entries[id], x.hideTok == t, x.a == 0 { c.alpha = 0 } }
                    }
                } else { e.hideTok = 0; e.c.layer.removeAllAnimations(); e.c.alpha = 0 }
            } else if cur == 0 || fresh {
                e.hideTok = 0; e.c.alpha = target
            } else if abs(cur - target) > 0.01 {
                e.hideTok = 0; run(maxD > 0 ? maxD : 0.25, 0, views: [], ts: [], masks: [], alphas: [(e.c, target)])
            }
            entries[id] = e
            if let s = e.sv { follow(s) }
            placed.append(id)
        }
        // 不見了的：一般情況直接拿掉（不留殘影）；關頁面、關面板、換一步時，跟著畫面滑走（被新的一頁蓋住）再拿掉
        var leaving: [UIView] = []
        let og = out?["g"] as? String
        for (id, e) in entries where !seen.contains(id) {
            if out != nil, og == nil || e.grp == og, e.c.alpha > 0.01, !e.c.isHidden { leaving.append(e.c) } else { e.c.removeFromSuperview() }
            entries[id] = nil
        }
        for g in animated { if let a = anims?.first(where: { ($0["g"] as? String) == g }) { animate(group(g), a) } }
        if let out, !leaving.isEmpty {
            let x = PassThroughView(); x.backgroundColor = .clear; x.frame = layer.bounds
            let ref = group((out["ref"] as? String) ?? og ?? "p")
            if ((out["above"] as? Int) ?? 0) == 1 { layer.insertSubview(x, aboveSubview: ref) } else { layer.insertSubview(x, belowSubview: ref) }
            // 從原本那一層目前的位置接著滑走（那一層這次自己也要動的話，就從原位開始）
            if let og, let src = groups[og], !animated.contains(og) { x.transform = src.layer.presentation()?.affineTransform() ?? src.transform }
            for v in leaving { x.addSubview(v) }
            var spec = out; spec["t0"] = nil
            let T0 = x.transform, T1 = Self.tr(Self.nums(out["t"])) ?? T0
            var masks: [(UIView, CGRect)] = []
            if let c0 = Self.rect(out["c0"]) {
                let m = maskView(x); m.frame = c0.offsetBy(dx: -T0.tx, dy: -T0.ty)
                let c1 = Self.rect(out["c1"]) ?? c0
                masks.append((m, c1.offsetBy(dx: -T1.tx, dy: -T1.ty)))
            }
            let a1: CGFloat? = out["a"] != nil ? Self.num(out["a"]) : nil
            run(Double(Self.num(out["d"])), 0, views: [x], ts: [T1], masks: masks, alphas: a1.map { a in leaving.map { ($0, a) } } ?? [], done: [x])
            _ = spec
        }
        let live = Set(entries.values.compactMap { $0.sv.map(ObjectIdentifier.init) })
        for k in watch.keys where !live.contains(k) { watch[k]?.invalidate(); watch[k] = nil }
        return placed
    }
}
