import ActivityKit
import BackgroundTasks
import Foundation

// 即時動態：開啟後在鎖定畫面和動態島顯示持股損益
// 沒有推播（免費帳號不能用）時，App 開著時每 5 秒更新；在背景時由 iOS 安排的背景更新偶爾更新
@MainActor
final class LiveManager: ObservableObject {
    static let shared = LiveManager()
    nonisolated static let refreshTask = "com.wuhank.jiucai.refresh"
    @Published private(set) var running = false

    private var activity: Activity<JiuCaiLiveAttributes>? {
        Activity<JiuCaiLiveAttributes>.activities.first
    }

    init() { running = activity != nil }

    var enabled: Bool { ActivityAuthorizationInfo().areActivitiesEnabled }

    // 使用者有開即時動態（重新安裝 App 時 iOS 會把即時動態關掉，打開 App 時自動恢復）
    private var wanted: Bool {
        get { UserDefaults.standard.bool(forKey: "liveWanted") }
        set { UserDefaults.standard.set(newValue, forKey: "liveWanted") }
    }
    private var endedDay: String {
        get { UserDefaults.standard.string(forKey: "liveEndedDay") ?? "" }
        set { UserDefaults.standard.set(newValue, forKey: "liveEndedDay") }
    }

    func restoreIfNeeded(_ s: Summary) {
        guard wanted, activity == nil, endedDay != Portfolio.taipeiDay() || Portfolio.isMarketHours() else { return }
        start(with: s)
    }

    func start(with s: Summary) {
        guard enabled else { return }
        wanted = true
        if activity == nil { UserDefaults.standard.set(Date(), forKey: "liveStartedAt") }
        let content = ActivityContent(state: JiuCaiLiveAttributes.ContentState(s), staleDate: Date().addingTimeInterval(30 * 60))
        if let a = activity {
            Task { await a.update(content) }
            running = true
        } else {
            running = (try? Activity.request(attributes: JiuCaiLiveAttributes(), content: content, pushType: nil)) != nil
        }
        scheduleBackground()
    }

    func update(with s: Summary) {
        guard let a = activity else { running = false; return }
        let content = ActivityContent(state: JiuCaiLiveAttributes.ContentState(s), staleDate: Date().addingTimeInterval(30 * 60))
        Task { await a.update(content) }
        // 收盤後過一段時間自動結束
        // 只在「盤中就開著、今天收盤了」時自動結束；收盤後或假日才開的，保留到使用者自己關
        if !Portfolio.isMarketHours() && s.d == Portfolio.taipeiDay() && Self.afterClose() && Self.startedBeforeClose() {
            Task { await a.end(content, dismissalPolicy: .after(Date().addingTimeInterval(60 * 60))) }
            running = false
            endedDay = Portfolio.taipeiDay()
        }
    }

    func stop() {
        wanted = false
        for a in Activity<JiuCaiLiveAttributes>.activities {
            Task { await a.end(nil, dismissalPolicy: .immediate) }
        }
        running = false
    }

    private static func startedBeforeClose() -> Bool {
        guard let t = UserDefaults.standard.object(forKey: "liveStartedAt") as? Date else { return true }
        var cal = Calendar(identifier: .gregorian)
        cal.timeZone = TimeZone(identifier: "Asia/Taipei")!
        guard let close = cal.date(bySettingHour: 13, minute: 30, second: 0, of: Date()) else { return true }
        return t < close
    }

    private static func afterClose() -> Bool {
        var cal = Calendar(identifier: .gregorian)
        cal.timeZone = TimeZone(identifier: "Asia/Taipei")!
        let d = Date()
        return cal.component(.hour, from: d) * 60 + cal.component(.minute, from: d) >= 14 * 60 + 30
    }

    // 背景更新（iOS 決定時間，通常 15 分鐘以上一次）
    nonisolated static func registerBackground() {
        BGTaskScheduler.shared.register(forTaskWithIdentifier: refreshTask, using: nil) { task in
            guard let task = task as? BGAppRefreshTask else { return }
            let work = Task {
                if let s = try? await Portfolio.fetch() {
                    await MainActor.run { LiveManager.shared.update(with: s) }
                }
                task.setTaskCompleted(success: true)
            }
            task.expirationHandler = { work.cancel() }
            Task { @MainActor in LiveManager.shared.scheduleBackground() }
        }
    }

    func scheduleBackground() {
        guard activity != nil else { return }
        let r = BGAppRefreshTaskRequest(identifier: Self.refreshTask)
        r.earliestBeginDate = Date().addingTimeInterval(5 * 60)
        try? BGTaskScheduler.shared.submit(r)
    }
}
