import SwiftUI
import WebKit
import UIKit

@main
struct RewindMatch3App: App {
    var body: some Scene {
        WindowGroup {
            GameSurface()
                .ignoresSafeArea()
                .statusBarHidden(true)
                .preferredColorScheme(.light)
        }
    }
}

struct GameSurface: UIViewRepresentable {
    func makeCoordinator() -> GameBridge { GameBridge() }

    func makeUIView(context: Context) -> WKWebView {
        let configuration = WKWebViewConfiguration()
        let scripts = configuration.userContentController
        scripts.add(context.coordinator, name: "impact")
        scripts.add(context.coordinator, name: "checkpoint")
        scripts.add(context.coordinator, name: "csv")
        scripts.addUserScript(WKUserScript(source: GameBridge.storageScript(),
                                            injectionTime: .atDocumentStart,
                                            forMainFrameOnly: true))
        configuration.websiteDataStore = .default()
        configuration.allowsInlineMediaPlayback = true
        let web = WKWebView(frame: .zero, configuration: configuration)
        web.isOpaque = false
        web.backgroundColor = UIColor(red: 0.26, green: 0.75, blue: 0.97, alpha: 1)
        web.navigationDelegate = context.coordinator
        web.allowsBackForwardNavigationGestures = false
        web.scrollView.contentInsetAdjustmentBehavior = .never
        web.scrollView.bounces = false
        web.scrollView.isScrollEnabled = false
        web.scrollView.pinchGestureRecognizer?.isEnabled = false
        context.coordinator.load(web)
        return web
    }

    func updateUIView(_ web: WKWebView, context: Context) {}

    static func dismantleUIView(_ web: WKWebView, coordinator: GameBridge) {
        web.stopLoading()
        web.navigationDelegate = nil
        web.configuration.userContentController.removeAllScriptMessageHandlers()
    }
}

final class GameBridge: NSObject, WKScriptMessageHandler, WKNavigationDelegate {
    private static let backupKey = "rw_ios_v4_backup"
    private let light = UIImpactFeedbackGenerator(style: .light)
    private let heavy = UIImpactFeedbackGenerator(style: .medium)

    func load(_ web: WKWebView) {
        guard let file = Bundle.main.url(forResource: "index", withExtension: "html", subdirectory: "dist") else {
            web.loadHTMLString("<h1>缺少游戏资源</h1><p>请检查构建中的 dist 文件夹。</p>", baseURL: nil)
            return
        }
        var components = URLComponents(url: file, resolvingAgainstBaseURL: false)
        #if DEBUG
        if let mode = UserDefaults.standard.string(forKey: "demo"),
           ["login", "home", "map", "pregame", "game", "tutorial"].contains(mode) {
            components?.queryItems = [URLQueryItem(name: "demo", value: mode)]
        }
        #endif
        web.loadFileURL(components?.url ?? file, allowingReadAccessTo: file.deletingLastPathComponent())
        light.prepare()
        heavy.prepare()
    }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) { load(webView) }

    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        let url = action.request.url
        let allowed = url?.isFileURL == true || url?.absoluteString == "about:blank"
        decisionHandler(allowed ? .allow : .cancel)
    }

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.frameInfo.isMainFrame, message.frameInfo.request.url?.isFileURL == true,
              let value = message.body as? String else { return }
        switch message.name {
        case "impact":
            let generator = value == "heavy" ? heavy : light
            generator.impactOccurred()
            generator.prepare()
        case "csv":
            guard value.utf8.count < 600_000,
                  let web = message.webView,
                  let presenter = web.window?.rootViewController,
                  presenter.presentedViewController == nil else { return }
            let file = FileManager.default.temporaryDirectory.appendingPathComponent("Rewind.csv")
            do {
                try value.write(to: file, atomically: true, encoding: .utf8)
            } catch { return }
            let sheet = UIActivityViewController(activityItems: [file], applicationActivities: nil)
            sheet.popoverPresentationController?.sourceView = web
            sheet.popoverPresentationController?.sourceRect = CGRect(x: web.bounds.midX, y: web.bounds.midY, width: 1, height: 1)
            sheet.completionWithItemsHandler = { _, _, _, _ in
                try? FileManager.default.removeItem(at: file)
            }
            presenter.present(sheet, animated: true)
        case "checkpoint":
            guard value.utf8.count < 1_500_000, let data = value.data(using: .utf8),
                  let _ = try? JSONSerialization.jsonObject(with: data) as? [String: Any] else { return }
            UserDefaults.standard.set(data, forKey: Self.backupKey)
        default: break
        }
    }

    // Read only the old game progress. The old name and email stay in the legacy record.
    private static func legacyProgress() -> Data? {
        guard let data = UserDefaults.standard.data(forKey: "rw_ios_profile_v2"),
              let profile = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
              let progress = profile["progress"] as? [String: [String: Any]] else { return nil }
        var stars: [String: Int] = [:]
        var level = 1, best = 0, wins = 0
        for (key, row) in progress {
            guard let id = Int(key), (1...45).contains(id),
                  let count = row["wins"] as? Int, count > 0 else { continue }
            stars[key] = min(3, max(1, row["stars"] as? Int ?? 1))
            level = min(45, max(level, id + 1))
            best = max(best, row["bestScore"] as? Int ?? 0)
            wins += count
        }
        let settings = profile["settings"] as? [String: Bool]
        let migrated: [String: Any] = [
            "coins": profile["coins"] as? Int ?? 60, "level": level, "stars": stars,
            "sound": settings?["soundOn"] ?? true, "haptics": settings?["hapticsOn"] ?? true,
            "stats": ["bestScore": best, "wins": wins]
        ]
        return try? JSONSerialization.data(withJSONObject: migrated)
    }

    static func storageScript() -> String {
        let saved = UserDefaults.standard.data(forKey: backupKey) ?? legacyProgress()
        let base64 = saved?.base64EncodedString() ?? ""
        return """
        (() => {
            const key = 'rw_meta_v1', backup = '\(base64)';
            try {
                if (!localStorage.getItem(key) && backup) {
                    const bytes = Uint8Array.from(atob(backup), c => c.charCodeAt(0));
                    localStorage.setItem(key, new TextDecoder().decode(bytes));
                }
                const write = Storage.prototype.setItem;
                Storage.prototype.setItem = function(k, v) {
                    write.call(this, k, v);
                    if (this === localStorage && k === key) {
                        window.webkit.messageHandlers.checkpoint.postMessage(String(v));
                    }
                };
            } catch (_) {}
        })();
        """
    }
}
