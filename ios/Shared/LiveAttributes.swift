#if os(iOS)
import ActivityKit
import Foundation

// 即時動態／動態島的資料
struct JiuCaiLiveAttributes: ActivityAttributes {
    struct ContentState: Codable, Hashable {
        var mv: Double
        var day: Double
        var dayR: Double
        var pl: Double
        var plR: Double
        var when: String
        var top: [Row]      // 市值最大的幾檔
        var island: String? // 動態島版面（App 設定裡挑）
        var lock: String?   // 鎖定畫面版面
        var watch: String?  // Apple Watch 上的版面
        var ix: Double? = nil   // 加權指數（動態島選「加權指數」時顯示）
        var ixY: Double? = nil  // 加權指數昨收
        var ixR: Double { if let p = ix, let y = ixY, y > 0 { return p / y - 1 }; return 0 }
    }
    struct Row: Codable, Hashable {
        var n: String
        var p: Double
        var r: Double
        var d: Double?      // 今日損益
    }
    var title: String = "韭菜紀錄"
}

extension JiuCaiLiveAttributes.ContentState {
    init(_ s: Summary) {
        self.init(mv: s.mv, day: s.day, dayR: s.dayR, pl: s.pl, plR: s.plR,
                  when: s.live ? "盤中 " + String(s.t.prefix(5)) : s.when,
                  top: s.items.prefix(4).map { .init(n: $0.n, p: $0.p, r: $0.r, d: $0.d) },
                  island: UserDefaults.standard.string(forKey: "liveIsland"),
                  lock: UserDefaults.standard.string(forKey: "liveLock"),
                  watch: UserDefaults.standard.string(forKey: "liveWatch"),
                  ix: s.ix, ixY: s.ixY)
    }
}
#endif
