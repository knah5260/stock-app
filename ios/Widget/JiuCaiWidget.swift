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
struct JiuCaiLive: Widget {
    var body: some WidgetConfiguration {
        ActivityConfiguration(for: JiuCaiLiveAttributes.self) { ctx in
            LockView(s: ctx.state)
                .activityBackgroundTint(Color(red: 0.09, green: 0.10, blue: 0.13))
                .activitySystemActionForegroundColor(.white)
        } dynamicIsland: { ctx in
            let s = ctx.state
            return DynamicIsland {
                DynamicIslandExpandedRegion(.leading) {
                    VStack(alignment: .leading, spacing: 2) {
                        Text("持股市值").font(.caption2).foregroundStyle(.secondary)
                        Text(Fmt.int(s.mv)).font(.title3.bold()).monospacedDigit().minimumScaleFactor(0.6).lineLimit(1)
                    }
                    .padding(.leading, 10).padding(.top, 8)   // 避開動態島的圓角
                }
                DynamicIslandExpandedRegion(.trailing) {
                    VStack(alignment: .trailing, spacing: 2) {
                        Text("今日").font(.caption2).foregroundStyle(.secondary)
                        Text(Fmt.signed(s.day)).font(.title3.bold()).monospacedDigit().foregroundStyle(Color.trend(s.day)).minimumScaleFactor(0.6).lineLimit(1)
                    }
                    .padding(.trailing, 10).padding(.top, 8)
                }
                DynamicIslandExpandedRegion(.bottom) {
                    VStack(spacing: 4) {
                        HStack {
                            Text("未實現 \(Fmt.signed(s.pl))（\(Fmt.pct(s.plR))）").font(.caption).monospacedDigit().foregroundStyle(Color.trend(s.pl))
                            Spacer()
                            Text(s.when).font(.caption2).foregroundStyle(.secondary)
                        }
                        HStack(spacing: 10) {
                            ForEach(s.top, id: \.n) { r in
                                Text("\(r.n) \(Fmt.pct(r.r))").font(.caption2).monospacedDigit().foregroundStyle(Color.trend(r.r)).lineLimit(1)
                            }
                        }
                    }
                    .padding(.horizontal, 10).padding(.bottom, 6)
                }
            } compactLeading: {
                Text(s.day >= 0 ? "▲" : "▼").foregroundStyle(Color.trend(s.day))
            } compactTrailing: {
                Text(Fmt.wan(s.day)).monospacedDigit().foregroundStyle(Color.trend(s.day))
            } minimal: {
                Text(s.day >= 0 ? "▲" : "▼").foregroundStyle(Color.trend(s.day))
            }
            .widgetURL(URL(string: "jiucai://open"))
        }
    }
}

struct LockView: View {
    let s: JiuCaiLiveAttributes.ContentState
    var body: some View {
        HStack(alignment: .top, spacing: 14) {
            VStack(alignment: .leading, spacing: 4) {
                Text("持股市值").font(.caption2).foregroundStyle(.secondary)
                Text(Fmt.int(s.mv)).font(.system(size: 24, weight: .bold, design: .rounded)).monospacedDigit()
                Text(s.when).font(.caption2).foregroundStyle(.secondary)
            }
            Spacer()
            VStack(alignment: .trailing, spacing: 4) {
                Text("今日 \(Fmt.signed(s.day))（\(Fmt.pct(s.dayR))）").font(.subheadline.bold()).monospacedDigit().foregroundStyle(Color.trend(s.day))
                Text("未實現 \(Fmt.signed(s.pl))（\(Fmt.pct(s.plR))）").font(.caption).monospacedDigit().foregroundStyle(Color.trend(s.pl))
                ForEach(s.top, id: \.n) { r in
                    Text("\(r.n) \(Fmt.price(r.p)) \(Fmt.pct(r.r))").font(.caption2).monospacedDigit().foregroundStyle(Color.trend(r.r)).lineLimit(1)
                }
            }
        }
        .foregroundStyle(.white)
        .padding(14)
    }
}
