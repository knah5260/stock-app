import SwiftUI

struct WatchView: View {
    @EnvironmentObject var model: WatchModel
    @Environment(\.scenePhase) private var phase

    var body: some View {
        NavigationStack {
            List {
                if let s = model.summary {
                    VStack(alignment: .leading, spacing: 4) {
                        Text(s.live ? "盤中 \(String(s.t.prefix(5)))" : s.when).font(.caption2).foregroundStyle(.secondary)
                        Text(Fmt.int(s.mv)).font(.system(size: 26, weight: .bold, design: .rounded)).minimumScaleFactor(0.6).lineLimit(1)
                            .contentTransition(.numericText(value: s.mv))
                        stat("今日", s.day, s.dayR)
                        stat("未實現", s.pl, s.plR)
                    }
                    .listRowBackground(Color.clear)
                    ForEach(s.items) { i in
                        VStack(alignment: .leading, spacing: 2) {
                            HStack {
                                Text(i.n).font(.system(size: 15, weight: .semibold)).lineLimit(1)
                                Spacer(minLength: 4)
                                Text(Fmt.price(i.p)).font(.system(size: 15)).monospacedDigit()
                            }
                            HStack {
                                Text("\(i.d >= 0 ? "▲" : "▼") \(Fmt.signed(i.d))").font(.caption2).monospacedDigit()
                                Spacer(minLength: 4)
                                Text(Fmt.pct(i.r)).font(.caption2).monospacedDigit()
                            }
                            .foregroundStyle(Color.trend(i.r))
                        }
                    }
                } else if let e = model.error {
                    Text(e).font(.footnote).foregroundStyle(.secondary)
                } else {
                    ProgressView()
                }
                if model.summary != nil, let e = model.error {
                    Text(e).font(.footnote).foregroundStyle(.orange)
                }
            }
            .navigationTitle("韭菜紀錄")
        }
        .task { await model.refresh() }
        .onChange(of: phase) { _, p in if p == .active { Task { await model.refresh() } } }
    }

    private func stat(_ t: String, _ v: Double, _ r: Double) -> some View {
        HStack {
            Text(t).font(.caption2).foregroundStyle(.secondary)
            Spacer(minLength: 2)
            Text("\(Fmt.signed(v)) \(Fmt.pct(r))").font(.system(size: 13, weight: .semibold)).monospacedDigit()
                .foregroundStyle(Color.trend(v)).minimumScaleFactor(0.7).lineLimit(1)
        }
    }
}
