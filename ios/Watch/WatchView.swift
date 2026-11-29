import SwiftUI

struct WatchView: View {
    @EnvironmentObject var model: WatchModel
    @Environment(\.scenePhase) private var phase
    @State private var picking = false

    var body: some View {
        NavigationStack {
            List {
                if let s = model.summary {
                    VStack(alignment: .leading, spacing: 4) {
                        Text(s.live ? "盤中 \(String(s.t.prefix(5)))" : s.when).font(.caption2).foregroundStyle(.secondary)
                        Text(Fmt.int(s.mv)).font(.system(size: 26, weight: .bold, design: .rounded)).minimumScaleFactor(0.6).lineLimit(1)
                            .monospacedDigit().contentTransition(.numericText(value: s.mv))
                        stat("今日損益", s.day, s.dayR)
                        stat("未實現", s.pl, s.plR)
                    }
                    .listRowBackground(Color.clear)
                    ForEach(s.items) { i in
                        NavigationLink { HoldingDetail(i: i) } label: { row(i) }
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
            .animation(.default, value: model.summary)
            .navigationTitle("韭菜紀錄")
            .toolbar {
                if model.accts.count > 1 {
                    ToolbarItem(placement: .topBarTrailing) {
                        Button { picking = true } label: { Image(systemName: "person.2") }
                    }
                }
            }
            .sheet(isPresented: $picking) { AcctPicker(picking: $picking) }
        }
        .task { await model.refresh(); model.startTimer() }
        .onChange(of: phase) { _, p in
            if p == .active { Task { await model.refresh() }; model.startTimer() } else { model.stopTimer() }
        }
    }

    private func row(_ i: Summary.Item) -> some View {
        VStack(alignment: .leading, spacing: 2) {
            HStack {
                Text(i.n).font(.system(size: 15, weight: .semibold)).lineLimit(1)
                Spacer(minLength: 4)
                Text(Fmt.price(i.p)).font(.system(size: 15)).monospacedDigit().contentTransition(.numericText(value: i.p))
            }
            HStack {
                Text(Fmt.signed(i.d)).font(.caption2).monospacedDigit().contentTransition(.numericText(value: i.d))
                Spacer(minLength: 4)
                Text(Fmt.pct(i.r)).font(.caption2).monospacedDigit().contentTransition(.numericText(value: i.r))
            }
            .foregroundStyle(Color.trend(i.r))
        }
    }

    private func stat(_ t: String, _ v: Double, _ r: Double) -> some View {
        HStack {
            Text(t).font(.caption2).foregroundStyle(.secondary)
            Spacer(minLength: 2)
            Text("\(Fmt.signed(v)) \(Fmt.pct(r))").font(.system(size: 13, weight: .semibold)).monospacedDigit()
                .contentTransition(.numericText(value: v))
                .foregroundStyle(Color.trend(v)).minimumScaleFactor(0.7).lineLimit(1)
        }
    }
}

// 單檔細節
struct HoldingDetail: View {
    let i: Summary.Item
    var body: some View {
        let cost = i.v - i.pl
        List {
            VStack(alignment: .leading, spacing: 2) {
                Text(i.c).font(.caption2).foregroundStyle(.secondary)
                Text(Fmt.price(i.p)).font(.system(size: 28, weight: .bold, design: .rounded)).monospacedDigit()
                Text(Fmt.pct(i.r)).font(.caption).foregroundStyle(Color.trend(i.r))
            }
            .listRowBackground(Color.clear)
            line("股數", Fmt.int(i.u))
            line("均價", i.u > 0 ? Fmt.price(cost / i.u) : "—")
            line("成本", Fmt.int(cost))
            line("市值", Fmt.int(i.v))
            line("今日損益", Fmt.signed(i.d), Color.trend(i.d))
            line("未實現", Fmt.signed(i.pl), Color.trend(i.pl))
            line("報酬率", cost > 0 ? Fmt.pct(i.pl / cost) : "—", Color.trend(i.pl))
        }
        .navigationTitle(i.n)
    }
    private func line(_ k: String, _ v: String, _ c: Color = .primary) -> some View {
        HStack { Text(k).foregroundStyle(.secondary); Spacer(); Text(v).monospacedDigit().foregroundStyle(c) }.font(.footnote)
    }
}

// 切換帳戶（預設跟著手機的設定）
struct AcctPicker: View {
    @EnvironmentObject var model: WatchModel
    @Binding var picking: Bool
    var body: some View {
        List {
            Button { model.choose(""); picking = false } label: {
                HStack { Text("跟著手機"); Spacer(); if model.acct.isEmpty { Image(systemName: "checkmark") } }
            }
            ForEach(model.accts) { a in
                Button { model.choose(a.id); picking = false } label: {
                    HStack { Text(a.name).lineLimit(1); Spacer(); if model.acct == a.id { Image(systemName: "checkmark") } }
                }
            }
        }
        .navigationTitle("帳戶")
    }
}
