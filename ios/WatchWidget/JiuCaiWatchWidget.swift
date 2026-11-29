import WidgetKit
import SwiftUI

// Apple Watch 錶面小元件（複雜功能）／智慧型疊放
// 資料來源：手錶 App 存在 App Group 的最新報價摘要；小元件自己也會定時抓一次報價
@main
struct JiuCaiWatchWidgets: WidgetBundle {
    var body: some Widget { JiuCaiComplication() }
}

struct WEntry: TimelineEntry {
    let date: Date
    let summary: Summary?
}

struct WProvider: TimelineProvider {
    func placeholder(in context: Context) -> WEntry { WEntry(date: Date(), summary: WSample.summary) }
    func getSnapshot(in context: Context, completion: @escaping (WEntry) -> Void) {
        completion(WEntry(date: Date(), summary: context.isPreview ? WSample.summary : Portfolio.cached))
    }
    func getTimeline(in context: Context, completion: @escaping (Timeline<WEntry>) -> Void) {
        Task {
            var s = Portfolio.cached
            let h = Portfolio.holdings
            if !h.isEmpty, let fresh = try? await Portfolio.fetch(h) { s = fresh }
            let next = Date().addingTimeInterval(Portfolio.isMarketHours() ? 15 * 60 : 60 * 60)
            completion(Timeline(entries: [WEntry(date: Date(), summary: s)], policy: .after(next)))
        }
    }
}

enum WSample {
    static let summary = Summary(mv: 953360, cost: 1061692, day: -3417, dayR: -0.0036, pl: -108332, plR: -0.1023, d: "", t: "13:30:00", when: "11/27 收盤", live: false,
        items: [.init(c: "009816", n: "凱基台灣TOP50", p: 13.67, r: -0.0029, u: 48000, v: 656160, d: -1920, pl: -82557)])
}

struct JiuCaiComplication: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "JiuCaiComplication", provider: WProvider()) { e in
            ComplicationView(e: e).containerBackground(.fill.tertiary, for: .widget)
        }
        .configurationDisplayName("韭菜紀錄")
        .description("今日損益、持股市值")
        .supportedFamilies([.accessoryCircular, .accessoryRectangular, .accessoryInline, .accessoryCorner])
    }
}

struct ComplicationView: View {
    @Environment(\.widgetFamily) private var family
    let e: WEntry

    var body: some View {
        if let s = e.summary {
            switch family {
            case .accessoryCircular:
                // 圓環：今日漲跌幅（±3% 為滿圈）
                Gauge(value: min(abs(s.dayR), 0.03), in: 0...0.03) {
                    Text("今日")
                } currentValueLabel: {
                    Text(Fmt.wan(s.day)).font(.system(size: 11, weight: .semibold)).minimumScaleFactor(0.5)
                }
                .gaugeStyle(.accessoryCircular)
                .tint(Color.trend(s.day))
            case .accessoryInline:
                Text("今日 \(Fmt.signed(s.day))")
            case .accessoryCorner:
                Text(Fmt.wan(s.day))
                    .foregroundStyle(Color.trend(s.day))
                    .widgetLabel { Text("今日 \(Fmt.pct(s.dayR))") }
            default:
                VStack(alignment: .leading, spacing: 1) {
                    HStack {
                        Text("韭菜紀錄").font(.caption2).foregroundStyle(.secondary)
                        Spacer()
                        Text(s.live ? "盤中" : s.when).font(.caption2).foregroundStyle(.secondary).lineLimit(1)
                    }
                    Text(Fmt.int(s.mv)).font(.system(size: 17, weight: .bold, design: .rounded)).lineLimit(1)
                    Text("今日 \(Fmt.signed(s.day))（\(Fmt.pct(s.dayR))）").font(.caption2).foregroundStyle(Color.trend(s.day)).lineLimit(1)
                    Text("未實現 \(Fmt.signed(s.pl))").font(.caption2).foregroundStyle(Color.trend(s.pl)).lineLimit(1)
                }
            }
        } else {
            Text("打開 App").font(.caption2)
        }
    }
}

#Preview("圓形", as: .accessoryCircular) { JiuCaiComplication() } timeline: { WEntry(date: .now, summary: WSample.summary) }
#Preview("長方形", as: .accessoryRectangular) { JiuCaiComplication() } timeline: { WEntry(date: .now, summary: WSample.summary) }
#Preview("一行", as: .accessoryInline) { JiuCaiComplication() } timeline: { WEntry(date: .now, summary: WSample.summary) }
#Preview("角落", as: .accessoryCorner) { JiuCaiComplication() } timeline: { WEntry(date: .now, summary: WSample.summary) }
