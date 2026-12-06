import Foundation

// 報價中轉站回傳的摘要（/w?h=…&f=json）
struct Summary: Codable, Equatable {
    struct Item: Codable, Equatable, Identifiable {
        var c: String      // 代號
        var n: String      // 名稱
        var p: Double      // 現價
        var r: Double      // 今日漲跌幅
        var u: Double      // 股數
        var v: Double      // 市值
        var d: Double      // 今日損益
        var pl: Double     // 未實現損益
        var id: String { c }
    }
    var mv: Double
    var cost: Double
    var day: Double
    var dayR: Double
    var pl: Double
    var plR: Double
    var d: String
    var t: String
    var when: String
    var live: Bool
    var items: [Item]
    var ix: Double? = nil    // 加權指數（動態島可以選擇顯示）
    var ixY: Double? = nil   // 加權指數昨收
}

enum Portfolio {
    // 用 SideStore／AltStore 安裝時，App Group 會被改名，新名字寫在 Info.plist 的 ALTAppGroups
    static let group = (Bundle.main.object(forInfoDictionaryKey: "ALTAppGroups") as? [String])?.first ?? "group.com.wuhank.jiucai"
    static let quoteURL = "https://zq-quote.pages.dev/q"
    static let webApp = URL(string: "https://knah5260.github.io/stock-app/")!

    // App 群組（小工具讀得到）；簽署沒有群組時退回一般設定
    static var store: UserDefaults { UserDefaults(suiteName: group) ?? .standard }

    // 持股參數：代號-股數-成本_代號-股數-成本…（由網頁版「Apple Watch 捷徑」頁傳過來）
    static var holdings: String {
        get { store.string(forKey: "h") ?? "" }
        set { store.set(newValue, forKey: "h"); store.set(Date(), forKey: "hAt") }
    }
    static var holdingsAt: Date? { store.object(forKey: "hAt") as? Date }

    static var cached: Summary? {
        get { store.data(forKey: "sum").flatMap { try? JSONDecoder().decode(Summary.self, from: $0) } }
        set { store.set(newValue.flatMap { try? JSONEncoder().encode($0) }, forKey: "sum") }
    }

    // 從 jiucai://set?h=… 或捷徑網址（…/w?h=…）取出持股參數
    static func parseHoldings(from url: URL) -> String? {
        guard let q = URLComponents(url: url, resolvingAgainstBaseURL: false)?.queryItems,
              let h = q.first(where: { $0.name == "h" })?.value, !h.isEmpty else { return nil }
        return h
    }

    // 報價中轉站 /q 回傳的格式
    private struct Quotes: Decodable {
        struct Q: Decodable { var p: Double?; var y: Double?; var n: String? }
        var d: String?
        var t: String?
        var q: [String: Q]
    }

    // 加權指數：報價中轉站 /s（失敗就不顯示，不影響持股）
    private struct Spark: Decodable { struct Q: Decodable { var p: Double?; var y: Double? }; var q: [String: Q] }
    static func taiex() async -> (Double, Double)? {
        guard let u = URL(string: quoteURL.replacingOccurrences(of: "/q", with: "/s") + "?s=%5ETWII") else { return nil }
        var req = URLRequest(url: u, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 10)
        req.setValue("https://knah5260.github.io", forHTTPHeaderField: "Origin")
        guard let r = try? await URLSession.shared.data(for: req) else { return nil }
        let (data, resp) = r
        guard (resp as? HTTPURLResponse)?.statusCode == 200,
              let j = try? JSONDecoder().decode(Spark.self, from: data), let x = j.q["^TWII"], let p = x.p, let y = x.y, p > 0, y > 0 else { return nil }
        return (p, y)
    }

    // 抓即時報價，在手機上算出市值、今日損益、未實現損益（算法和網頁版持股頁一樣）
    static func fetch(_ h: String = holdings) async throws -> Summary {
        // 「@基準-日期」：網頁算好的今日損益基準（市值 − 今日損益），同一個交易日內用它算今日損益，和網頁一致
        var base: (v: Double, d: String)?
        for part in h.split(separator: "_") where part.hasPrefix("@") {
            let x = part.dropFirst().split(separator: "-").map(String.init)
            if x.count == 2, let v = Double(x[0]) { base = (v, x[1]) }
        }
        let hold: [(c: String, u: Double, cost: Double)] = h.split(separator: "_").filter { !$0.hasPrefix("@") }.compactMap { part in
            let x = part.split(separator: "-").map(String.init)
            guard x.count >= 2, let u = Double(x[1]), u > 0 else { return nil }
            return (x[0].uppercased(), u, x.count > 2 ? (Double(x[2]) ?? 0) : 0)
        }
        guard !hold.isEmpty else { throw URLError(.badURL) }
        let codes = Array(Set(hold.map { $0.c })).sorted().joined(separator: ",")
        async let ixTask = taiex()
        var req = URLRequest(url: URL(string: quoteURL + "?c=" + codes)!, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 15)
        req.setValue("https://knah5260.github.io", forHTTPHeaderField: "Origin")
        let (data, resp) = try await URLSession.shared.data(for: req)
        guard (resp as? HTTPURLResponse)?.statusCode == 200 else { throw URLError(.badServerResponse) }
        let qs = try JSONDecoder().decode(Quotes.self, from: data)
        var mv = 0.0, cost = 0.0, day = 0.0, prev = 0.0, pl = 0.0
        var items: [Summary.Item] = []
        for x in hold {
            guard let q = qs.q[x.c], let p = q.p, p > 0 else { continue }
            let v = p * x.u
            let fee = max(20, (v * 0.001425).rounded(.down))
            let isBond = x.c.hasPrefix("00") && x.c.hasSuffix("B")
            let tax = isBond ? 0 : (v * (x.c.hasPrefix("0") ? 0.001 : 0.003)).rounded(.down)
            let ipl = v - fee - tax - x.cost
            mv += v; cost += x.cost; pl += ipl
            var d = 0.0
            if let y = q.y, y > 0 { d = (p - y) * x.u; day += d; prev += y * x.u }
            items.append(.init(c: x.c, n: q.n ?? x.c, p: p, r: (q.y ?? 0) > 0 ? p / q.y! - 1 : 0, u: x.u, v: v, d: d, pl: ipl))
        }
        items.sort { $0.v > $1.v }
        if let b = base, b.d == qs.d, b.v > 0 { day = mv - b.v; prev = b.v }
        let today = taipeiDay()
        let d = qs.d ?? "", t = qs.t ?? ""
        let live = d == today && t < "13:30:00" && isMarketHours()
        let when = d == today ? (t >= "13:30:00" ? "今日收盤" : "盤中 " + String(t.prefix(5)))
            : (d.count == 8 ? "\(d.dropFirst(4).prefix(2))/\(d.suffix(2)) 收盤" : "")
        let s = Summary(mv: mv, cost: cost, day: day, dayR: prev > 0 ? day / prev : 0, pl: pl, plR: cost > 0 ? pl / cost : 0,
                        d: d, t: t, when: when, live: live, items: items)
        var s2 = s
        if let ix = await ixTask { s2.ix = ix.0; s2.ixY = ix.1 } else if let c = cached, c.ix != nil { s2.ix = c.ix; s2.ixY = c.ixY }
        cached = s2
        return s2
    }

    static func taipeiDay(_ date: Date = Date()) -> String {
        let f = DateFormatter(); f.calendar = Calendar(identifier: .gregorian)
        f.timeZone = TimeZone(identifier: "Asia/Taipei"); f.dateFormat = "yyyyMMdd"
        return f.string(from: date)
    }

    // 盤中（週一到週五 9:00–13:35）多更新，其他時間少更新
    static func isMarketHours(_ d: Date = Date()) -> Bool {
        var cal = Calendar(identifier: .gregorian)
        cal.timeZone = TimeZone(identifier: "Asia/Taipei")!
        let wd = cal.component(.weekday, from: d)
        guard (2...6).contains(wd) else { return false }
        let m = cal.component(.hour, from: d) * 60 + cal.component(.minute, from: d)
        return m >= 9 * 60 && m <= 13 * 60 + 35
    }
}

// 顯示格式：千分位整數、正負號、百分比
enum Fmt {
    static func int(_ v: Double) -> String {
        let f = NumberFormatter(); f.numberStyle = .decimal; f.maximumFractionDigits = 0
        return f.string(from: NSNumber(value: v.rounded())) ?? "\(Int(v))"
    }
    static func signed(_ v: Double) -> String { (v > 0 ? "+" : "") + int(v) }
    static func pct(_ r: Double) -> String { (r > 0 ? "+" : "") + String(format: "%.2f%%", r * 100) }
    static func price(_ p: Double) -> String {
        p >= 1000 || p == p.rounded() ? int(p) : String(format: p >= 100 ? "%.1f" : "%.2f", p)
    }
    // 萬為單位（小工具空間小）
    static func wan(_ v: Double) -> String {
        abs(v) >= 10000 ? String(format: "%.1f萬", v / 10000) : int(v)
    }
}
