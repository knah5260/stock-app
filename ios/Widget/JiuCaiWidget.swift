import WidgetKit
import SwiftUI
import ActivityKit

@main
struct JiuCaiWidgets: WidgetBundle {
    var body: some Widget {
        JiuCaiWidget()
        JiuCaiLive()
    }
}

struct Entry: TimelineEntry {
    let date: Date
    let summary: Summary?
    let hasHoldings: Bool
}

struct Provider: TimelineProvider {
    func placeholder(in context: Context) -> Entry { Entry(date: Date(), summary: Sample.summary, hasHoldings: true) }

    func getSnapshot(in context: Context, completion: @escaping (Entry) -> Void) {
        if context.isPreview { completion(placeholder(in: context)); return }
        completion(Entry(date: Date(), summary: Portfolio.cached, hasHoldings: !Portfolio.holdings.isEmpty))
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<Entry>) -> Void) {
        Task {
            let h = Portfolio.holdings
            var s = Portfolio.cached
            if !h.isEmpty, let fresh = try? await Portfolio.fetch(h) { s = fresh }
            // 盤中約 15 分鐘更新一次（iOS 會視情況調整），收盤後 1 小時
            let next = Date().addingTimeInterval(Portfolio.isMarketHours() ? 15 * 60 : 60 * 60)
            completion(Timeline(entries: [Entry(date: Date(), summary: s, hasHoldings: !h.isEmpty)], policy: .after(next)))
        }
    }
}

enum Sample {
    static let summary = Summary(mv: 814010, cost: 898415, day: -780, dayR: -0.001, pl: -84405, plR: -0.094, d: "", t: "13:30:00", when: "盤中", live: true,
        items: [.init(c: "009816", n: "凱基台灣TOP50", p: 13.71, r: -0.003, u: 48000, v: 658080, d: -1250, pl: -80317),
                .init(c: "2330", n: "台積電", p: 2170, r: 0.011, u: 100, v: 217000, d: 2000, pl: -16858)])
}

struct WidgetView: View {
    @Environment(\.widgetFamily) private var family
    let entry: Entry

    var body: some View {
        Group {
            if let s = entry.summary {
                switch family {
                case .accessoryInline: Text("今日 \(Fmt.signed(s.day))")
                case .accessoryRectangular: rect(s)
                case .systemMedium: medium(s)
                default: small(s)
                }
            } else {
                Text(entry.hasHoldings ? "讀取中…" : "打開韭菜紀錄 App 設定持股").font(.caption).foregroundStyle(.secondary)
            }
        }
        .widgetURL(URL(string: "jiucai://open"))
        .containerBackground(for: .widget) { Color(red: 0.09, green: 0.10, blue: 0.13) }
    }

    private func small(_ s: Summary) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            Text("持股市值").font(.caption2).foregroundStyle(.secondary)
            Text(Fmt.int(s.mv)).font(.system(size: 22, weight: .bold, design: .rounded)).minimumScaleFactor(0.6).lineLimit(1)
            Spacer(minLength: 2)
            line("今日", s.day, s.dayR)
            line("未實現", s.pl, s.plR)
            Text(s.live ? "盤中 \(String(s.t.prefix(5)))" : s.when).font(.system(size: 10)).foregroundStyle(.secondary)
        }
        .foregroundStyle(.white)
    }

    private func line(_ t: String, _ v: Double, _ r: Double) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            Text(t).font(.system(size: 10)).foregroundStyle(.secondary)
            Text("\(Fmt.signed(v))  \(Fmt.pct(r))").font(.system(size: 12, weight: .semibold)).monospacedDigit()
                .foregroundStyle(Color.trend(v)).minimumScaleFactor(0.7).lineLimit(1)
        }
    }

    private func medium(_ s: Summary) -> some View {
        HStack(spacing: 14) {
            small(s).frame(maxWidth: .infinity, alignment: .leading)
            VStack(alignment: .leading, spacing: 6) {
                ForEach(s.items.prefix(4)) { i in
                    HStack {
                        Text(i.n).font(.system(size: 12, weight: .semibold)).lineLimit(1)
                        Spacer(minLength: 4)
                        Text(Fmt.pct(i.r)).font(.system(size: 12)).monospacedDigit().foregroundStyle(Color.trend(i.r))
                    }
                }
                Spacer(minLength: 0)
            }
            .foregroundStyle(.white)
            .frame(maxWidth: .infinity)
        }
    }

    private func rect(_ s: Summary) -> some View {
        VStack(alignment: .leading, spacing: 1) {
            Text("市值 \(Fmt.wan(s.mv))").font(.headline).widgetAccentable()
            Text("今日 \(Fmt.signed(s.day))").font(.caption).monospacedDigit()
            Text("未實現 \(Fmt.signed(s.pl))").font(.caption).monospacedDigit()
        }
    }
}

struct JiuCaiWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "JiuCaiWidget", provider: Provider()) { WidgetView(entry: $0) }
            .configurationDisplayName("韭菜紀錄")
            .description("持股市值、今日損益、未實現損益")
            .supportedFamilies([.systemSmall, .systemMedium, .accessoryRectangular, .accessoryInline])
    }
}

// ---------- 即時動態（鎖定畫面）與動態島 ----------
// 版面在 App 設定裡挑：動態島 island（day／pct／mv／top）、鎖定畫面 lock（std／big／list／line）
// 數字變動時用 numericText 讓數字滾動
private extension Text {
    func roll(_ v: Double) -> some View { self.monospacedDigit().contentTransition(.numericText(value: v)) }
}

struct JiuCaiLive: Widget {
    var body: some WidgetConfiguration {
        ActivityConfiguration(for: JiuCaiLiveAttributes.self) { ctx in
            LiveContent(s: ctx.state)
                .activityBackgroundTint(Color(red: 0.09, green: 0.10, blue: 0.13))
                .activitySystemActionForegroundColor(.white)
        } dynamicIsland: { ctx in
            let s = ctx.state
            let lock = s.lock ?? "std"
            return DynamicIsland {
                DynamicIslandExpandedRegion(.leading) {
                    if lock != "big" {
                        VStack(alignment: .leading, spacing: 2) {
                            Text("持股市值").font(.caption2).foregroundStyle(.secondary)
                            Text(Fmt.int(s.mv)).font(.title3.bold()).roll(s.mv).minimumScaleFactor(0.6).lineLimit(1)
                        }
                        .padding(.leading, 10).padding(.top, 8)   // 避開動態島的圓角
                    }
                }
                DynamicIslandExpandedRegion(.trailing) {
                    if lock != "big" {
                        VStack(alignment: .trailing, spacing: 2) {
                            Text("今日損益").font(.caption2).foregroundStyle(.secondary)
                            Text(Fmt.signed(s.day)).font(.title3.bold()).roll(s.day).foregroundStyle(Color.trend(s.day)).minimumScaleFactor(0.6).lineLimit(1)
                        }
                        .padding(.trailing, 10).padding(.top, 8)
                    }
                }
                DynamicIslandExpandedRegion(.center) {
                    if lock == "big" {
                        VStack(spacing: 0) {
                            Text("今日損益").font(.caption2).foregroundStyle(.secondary)
                            Text(Fmt.signed(s.day)).font(.system(size: 30, weight: .bold, design: .rounded)).roll(s.day).foregroundStyle(Color.trend(s.day))
                            Text(Fmt.pct(s.dayR)).font(.caption).roll(s.dayR).foregroundStyle(Color.trend(s.day))
                        }
                        .padding(.top, 6)
                    }
                }
                DynamicIslandExpandedRegion(.bottom) {
                    VStack(spacing: 4) {
                        if s.island == "idx", let ix = s.ix {
                            HStack {
                                Text("加權指數").font(.caption).foregroundStyle(.secondary)
                                Text(Fmt.int(ix)).font(.caption.bold()).roll(ix)
                                Spacer()
                                Text(Fmt.signed(ix - (s.ixY ?? ix)) + "（" + Fmt.pct(s.ixR) + "）").font(.caption).roll(s.ixR).foregroundStyle(Color.trend(s.ixR))
                            }
                        }
                        switch lock {
                        case "list":
                            ForEach(s.top, id: \.n) { r in HoldRow(r: r) }
                        case "big":
                            HStack {
                                Text("市值 \(Fmt.int(s.mv))").font(.caption).roll(s.mv)
                                Spacer()
                                Text("未實現 \(Fmt.signed(s.pl))").font(.caption).roll(s.pl).foregroundStyle(Color.trend(s.pl))
                            }
                        case "line":
                            HStack {
                                Text("未實現 \(Fmt.signed(s.pl))（\(Fmt.pct(s.plR))）").font(.caption).roll(s.pl).foregroundStyle(Color.trend(s.pl))
                                Spacer()
                                Text(s.when).font(.caption2).foregroundStyle(.secondary)
                            }
                        default:
                            HStack {
                                Text("未實現 \(Fmt.signed(s.pl))（\(Fmt.pct(s.plR))）").font(.caption).roll(s.pl).foregroundStyle(Color.trend(s.pl))
                                Spacer()
                                Text(s.when).font(.caption2).foregroundStyle(.secondary)
                            }
                            HStack(spacing: 10) {
                                ForEach(s.top.prefix(3), id: \.n) { r in
                                    Text("\(r.n) \(Fmt.pct(r.r))").font(.caption2).roll(r.r).foregroundStyle(Color.trend(r.r)).lineLimit(1)
                                }
                            }
                        }
                    }
                    .padding(.horizontal, 10).padding(.bottom, 6)
                }
            } compactLeading: {
                IslandSide(s: s, leading: true).padding(.leading, 2)
            } compactTrailing: {
                IslandSide(s: s, leading: false).padding(.trailing, 2)
            } minimal: {
                if s.island == "idx", s.ix != nil {
                    Text(String(format: "%.1f", s.ixR * 100)).font(.caption2.bold()).roll(s.ixR).foregroundStyle(Color.trend(s.ixR)).minimumScaleFactor(0.5).lineLimit(1)
                } else {
                Text(Fmt.wan(s.day)).font(.caption2.bold()).roll(s.day).foregroundStyle(Color.trend(s.day)).minimumScaleFactor(0.5).lineLimit(1)
            }
            }
            .widgetURL(URL(string: "jiucai://open"))
            .keylineTint(Color.trend(s.island == "idx" ? s.ixR : s.day))
        }
        .supplementalActivityFamilies([.small])   // Apple Watch 智慧型疊放
    }
}

// 鎖定畫面用 LockView；Apple Watch（.small）用 WatchLiveView
struct LiveContent: View {
    @Environment(\.activityFamily) private var family
    let s: JiuCaiLiveAttributes.ContentState
    var body: some View {
        if family == .small { WatchLiveView(s: s) } else { LockView(s: s) }
    }
}

// Apple Watch 上的即時動態：版面在手機 App 設定裡挑（day／mv／top）
struct WatchLiveView: View {
    let s: JiuCaiLiveAttributes.ContentState
    var body: some View {
        Group {
            switch s.watch ?? "day" {
            case "mv":
                VStack(alignment: .leading, spacing: 1) {
                    Text("持股市值").font(.caption2).foregroundStyle(.secondary)
                    Text(Fmt.int(s.mv)).font(.system(size: 20, weight: .bold, design: .rounded)).roll(s.mv)
                    Text("今日損益 \(Fmt.signed(s.day))").font(.caption).roll(s.day).foregroundStyle(Color.trend(s.day))
                }
                .frame(maxWidth: .infinity, alignment: .leading)
            case "top":
                VStack(alignment: .leading, spacing: 2) {
                    HStack {
                        Text("今日損益").font(.caption2).foregroundStyle(.secondary)
                        Spacer()
                        Text(Fmt.signed(s.day)).font(.caption.bold()).roll(s.day).foregroundStyle(Color.trend(s.day))
                    }
                    ForEach(s.top.prefix(2), id: \.n) { r in
                        HStack {
                            Text(r.n).font(.caption2).lineLimit(1)
                            Spacer(minLength: 2)
                            Text(Fmt.pct(r.r)).font(.caption2).roll(r.r).foregroundStyle(Color.trend(r.r))
                        }
                    }
                }
            default:
                VStack(alignment: .leading, spacing: 1) {
                    Text("今日損益").font(.caption2).foregroundStyle(.secondary)
                    Text(Fmt.signed(s.day)).font(.system(size: 24, weight: .bold, design: .rounded)).roll(s.day).foregroundStyle(Color.trend(s.day))
                    Text(Fmt.pct(s.dayR)).font(.caption).roll(s.dayR).foregroundStyle(Color.trend(s.day))
                }
                .frame(maxWidth: .infinity, alignment: .leading)
            }
        }
        .foregroundStyle(.white)
        .padding(10)
    }
}

// 動態島收合時左右兩邊
struct IslandSide: View {
    let s: JiuCaiLiveAttributes.ContentState
    let leading: Bool
    var body: some View {
        let c = Color.trend(s.day)
        switch (s.island ?? "day", leading) {
        case ("pct", true): Text(Fmt.signed(s.day)).roll(s.day).foregroundStyle(c)
        case ("pct", false): Text(Fmt.pct(s.dayR)).roll(s.dayR).foregroundStyle(c)
        case ("mv", true): Text(Fmt.wan(s.mv)).roll(s.mv).foregroundStyle(.white)
        case ("idx", true): Text(s.ix.map { Fmt.int($0) } ?? "加權").roll(s.ix ?? 0).foregroundStyle(.white)
        case ("idx", false): Text(s.ix == nil ? "—" : Fmt.pct(s.ixR)).roll(s.ixR).foregroundStyle(Color.trend(s.ixR))
        case ("top", true): Text(s.top.first?.n ?? "—").foregroundStyle(.white).lineLimit(1).frame(maxWidth: 110, alignment: .leading)
        case ("top", false):
            let r = s.top.first?.r ?? 0
            Text(Fmt.pct(r)).roll(r).foregroundStyle(Color.trend(r))
        case (_, true): Text("今日損益").foregroundStyle(c)
        default: Text(Fmt.signed(s.day)).roll(s.day).foregroundStyle(c)
        }
    }
}

struct HoldRow: View {
    let r: JiuCaiLiveAttributes.Row
    var body: some View {
        HStack(spacing: 8) {
            Text(r.n).font(.caption).lineLimit(1)
            Spacer(minLength: 4)
            Text(Fmt.price(r.p)).font(.caption).roll(r.p)
            Text(Fmt.pct(r.r)).font(.caption).roll(r.r).foregroundStyle(Color.trend(r.r)).frame(minWidth: 52, alignment: .trailing)
            if let d = r.d {
                Text(Fmt.signed(d)).font(.caption).roll(d).foregroundStyle(Color.trend(d)).frame(minWidth: 52, alignment: .trailing)
            }
        }
    }
}

struct LockView: View {
    let s: JiuCaiLiveAttributes.ContentState
    var body: some View {
        Group {
            switch s.lock ?? "std" {
            case "big":
                VStack(spacing: 2) {
                    Text("今日損益").font(.caption2).foregroundStyle(.secondary)
                    Text(Fmt.signed(s.day)).font(.system(size: 36, weight: .bold, design: .rounded)).roll(s.day).foregroundStyle(Color.trend(s.day))
                    Text(Fmt.pct(s.dayR)).font(.subheadline).roll(s.dayR).foregroundStyle(Color.trend(s.day))
                    HStack(spacing: 14) {
                        Text("市值 \(Fmt.int(s.mv))").roll(s.mv)
                        Text("未實現 \(Fmt.signed(s.pl))").roll(s.pl).foregroundStyle(Color.trend(s.pl))
                    }
                    .font(.caption)
                    Text(s.when).font(.caption2).foregroundStyle(.secondary)
                }
                .frame(maxWidth: .infinity)
            case "list":
                VStack(spacing: 5) {
                    HStack {
                        Text("今日損益").font(.caption).foregroundStyle(.secondary)
                        Spacer()
                        Text("\(Fmt.signed(s.day))（\(Fmt.pct(s.dayR))）").font(.subheadline.bold()).roll(s.day).foregroundStyle(Color.trend(s.day))
                    }
                    ForEach(s.top, id: \.n) { r in HoldRow(r: r) }
                    HStack {
                        Text("市值 \(Fmt.int(s.mv))").roll(s.mv)
                        Spacer()
                        Text(s.when).foregroundStyle(.secondary)
                    }
                    .font(.caption2)
                }
            case "line":
                HStack {
                    VStack(alignment: .leading, spacing: 1) { Text("市值").font(.caption2).foregroundStyle(.secondary); Text(Fmt.int(s.mv)).font(.subheadline.bold()).roll(s.mv) }
                    Spacer()
                    VStack(spacing: 1) { Text("今日損益").font(.caption2).foregroundStyle(.secondary); Text(Fmt.signed(s.day)).font(.subheadline.bold()).roll(s.day).foregroundStyle(Color.trend(s.day)) }
                    Spacer()
                    VStack(alignment: .trailing, spacing: 1) { Text("未實現").font(.caption2).foregroundStyle(.secondary); Text(Fmt.signed(s.pl)).font(.subheadline.bold()).roll(s.pl).foregroundStyle(Color.trend(s.pl)) }
                }
            default:
                HStack(alignment: .top, spacing: 14) {
                    VStack(alignment: .leading, spacing: 4) {
                        Text("持股市值").font(.caption2).foregroundStyle(.secondary)
                        Text(Fmt.int(s.mv)).font(.system(size: 24, weight: .bold, design: .rounded)).roll(s.mv)
                        Text(s.when).font(.caption2).foregroundStyle(.secondary)
                    }
                    Spacer()
                    VStack(alignment: .trailing, spacing: 4) {
                        Text("今日損益 \(Fmt.signed(s.day))（\(Fmt.pct(s.dayR))）").font(.subheadline.bold()).roll(s.day).foregroundStyle(Color.trend(s.day))
                        Text("未實現 \(Fmt.signed(s.pl))（\(Fmt.pct(s.plR))）").font(.caption).roll(s.pl).foregroundStyle(Color.trend(s.pl))
                        ForEach(s.top.prefix(3), id: \.n) { r in
                            Text("\(r.n) \(Fmt.price(r.p)) \(Fmt.pct(r.r))").font(.caption2).roll(r.r).foregroundStyle(Color.trend(r.r)).lineLimit(1)
                        }
                    }
                }
            }
        }
        .foregroundStyle(.white)
        .padding(14)
    }
}

// MARK: - Xcode 預覽（右邊的畫布）
extension JiuCaiLiveAttributes.ContentState {
    static func sample(_ island: String = "day", _ lock: String = "std", _ watch: String = "day") -> Self {
        var s = JiuCaiLiveAttributes.ContentState(Sample.summary)
        s.island = island; s.lock = lock; s.watch = watch
        return s
    }
    static let sample = sample()
}

#Preview("小工具・小", as: .systemSmall) { JiuCaiWidget() } timeline: { Entry(date: .now, summary: Sample.summary, hasHoldings: true) }
#Preview("小工具・中", as: .systemMedium) { JiuCaiWidget() } timeline: { Entry(date: .now, summary: Sample.summary, hasHoldings: true) }
#Preview("鎖定畫面", as: .accessoryRectangular) { JiuCaiWidget() } timeline: { Entry(date: .now, summary: Sample.summary, hasHoldings: true) }
#Preview("即時動態・鎖定畫面", as: .content, using: JiuCaiLiveAttributes()) { JiuCaiLive() } contentStates: { JiuCaiLiveAttributes.ContentState.sample }
#Preview("動態島・展開", as: .dynamicIsland(.expanded), using: JiuCaiLiveAttributes()) { JiuCaiLive() } contentStates: { JiuCaiLiveAttributes.ContentState.sample }
#Preview("動態島・小", as: .dynamicIsland(.compact), using: JiuCaiLiveAttributes()) { JiuCaiLive() } contentStates: { JiuCaiLiveAttributes.ContentState.sample }
#Preview("動態島・最小", as: .dynamicIsland(.minimal), using: JiuCaiLiveAttributes()) { JiuCaiLive() } contentStates: { JiuCaiLiveAttributes.ContentState.sample }
#Preview("鎖定畫面・大字", as: .content, using: JiuCaiLiveAttributes()) { JiuCaiLive() } contentStates: { JiuCaiLiveAttributes.ContentState.sample("day", "big") }
#Preview("鎖定畫面・清單", as: .content, using: JiuCaiLiveAttributes()) { JiuCaiLive() } contentStates: { JiuCaiLiveAttributes.ContentState.sample("day", "list") }
#Preview("鎖定畫面・一行", as: .content, using: JiuCaiLiveAttributes()) { JiuCaiLive() } contentStates: { JiuCaiLiveAttributes.ContentState.sample("day", "line") }
#Preview("動態島・四種收合", as: .dynamicIsland(.compact), using: JiuCaiLiveAttributes()) { JiuCaiLive() } contentStates: {
    JiuCaiLiveAttributes.ContentState.sample("day"); JiuCaiLiveAttributes.ContentState.sample("pct"); JiuCaiLiveAttributes.ContentState.sample("mv"); JiuCaiLiveAttributes.ContentState.sample("top")
}
#Preview("動態島・展開清單", as: .dynamicIsland(.expanded), using: JiuCaiLiveAttributes()) { JiuCaiLive() } contentStates: { JiuCaiLiveAttributes.ContentState.sample("day", "list") }
#Preview("動態島・展開大字", as: .dynamicIsland(.expanded), using: JiuCaiLiveAttributes()) { JiuCaiLive() } contentStates: { JiuCaiLiveAttributes.ContentState.sample("day", "big") }
#Preview("手錶即時動態", as: .content, using: JiuCaiLiveAttributes()) { JiuCaiLive() } contentStates: {
    JiuCaiLiveAttributes.ContentState.sample("day", "std", "day"); JiuCaiLiveAttributes.ContentState.sample("day", "std", "mv"); JiuCaiLiveAttributes.ContentState.sample("day", "std", "top")
}
