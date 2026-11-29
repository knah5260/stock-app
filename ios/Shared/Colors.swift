import SwiftUI

// 台股習慣：漲紅跌綠
extension Color {
    static func trend(_ v: Double) -> Color {
        v > 0 ? Color(red: 1.0, green: 0.42, blue: 0.42) : v < 0 ? Color(red: 0.29, green: 0.87, blue: 0.58) : .secondary
    }
}
