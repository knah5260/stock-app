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

    // 只算還在顯示中的；已結束（.ended）的即時動態仍會留在清單裡一段時間，不能拿來更新
    private var activity: Activity<JiuCaiLiveAttributes>? {
        Activity<JiuCaiLiveAttributes>.activities.first { $0.activityState == .active || $0.activityState == .stale }
    }

    init() { running = activity != nil }

    var enabled: Bool { ActivityAuthorizationInfo().areActivitiesEnabled }

    // 使用者有開即時動態（重新安裝 App 時 iOS 會把即時動態關掉，打開 App 時自動恢復）
    private var wanted: Bool {
        get { UserDefaults.standard.bool(forKey: "liveWanted") }
        set { UserDefaults.standard.set(newValue, forKey: "liveWanted") }
    }

    // 全天候顯示：使用者開了就一直顯示，直到自己關掉。
    // iOS 規定一個即時動態最多顯示 8 小時，所以打開 App 時若已開超過 6 小時就換一個新的，重新計時。
    func restoreIfNeeded(_ s: Summary) {
        guard wanted else { return }
        let t = UserDefaults.standard.object(forKey: "liveStartedAt") as? Date ?? .distantPast
        if activity == nil {
            start(with: s)
        } else if Date().timeIntervalSince(t) > 6 * 3600 {
            for a in Activity<JiuCaiLiveAttributes>.activities { Task { await a.end(nil, dismissalPolicy: .immediate) } }
            UserDefaults.standard.set(Date(), forKey: "liveStartedAt")
            let content = ActivityContent(state: JiuCaiLiveAttributes.ContentState(s), staleDate: nil)
            running = (try? Activity.request(attributes: JiuCaiLiveAttributes(), content: content, pushType: nil)) != nil
        }
    }

    func start(with s: Summary) {
        guard enabled else { return }
        wanted = true
        if activity == nil { UserDefaults.standard.set(Date(), forKey: "liveStartedAt") }
        let content = ActivityContent(state: JiuCaiLiveAttributes.ContentState(s), staleDate: nil)
        if let a = activity {
            Task { await a.update(content) }
            running = true
        } else {
            // 清掉已結束但還留在鎖定畫面的舊即時動態
            for a in Activity<JiuCaiLiveAttributes>.activities { Task { await a.end(nil, dismissalPolicy: .immediate) } }
            running = (try? Activity.request(attributes: JiuCaiLiveAttributes(), content: content, pushType: nil)) != nil
        }
        scheduleBackground()
    }

    func update(with s: Summary) {
        guard let a = activity else { running = false; return }
        let content = ActivityContent(state: JiuCaiLiveAttributes.ContentState(s), staleDate: nil)
        Task { await a.update(content) }
    }

    func stop() {
        wanted = false
        for a in Activity<JiuCaiLiveAttributes>.activities {
            Task { await a.end(nil, dismissalPolicy: .immediate) }
        }
        running = false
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
