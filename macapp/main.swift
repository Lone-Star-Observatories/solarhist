// Solar X-ray History.app: a native window around the local server.
// Starts the project's uvicorn server if it isn't already running, and stops it again on quit.
import Cocoa
import WebKit

let port = 8765
let base = URL(string: "http://127.0.0.1:\(port)/")!
let project = URL(fileURLWithPath: Bundle.main.object(forInfoDictionaryKey: "SolarHistProject") as? String ?? "")
let logURL = FileManager.default.homeDirectoryForCurrentUser.appendingPathComponent("Library/Logs/SolarXrayHistory.log")

final class App: NSObject, NSApplicationDelegate, WKNavigationDelegate, WKUIDelegate, WKDownloadDelegate {
    var window: NSWindow!
    var web: WKWebView!
    var server: Process?

    func applicationDidFinishLaunching(_ note: Notification) {
        buildMenu()
        web = WKWebView(frame: .zero, configuration: WKWebViewConfiguration())
        web.navigationDelegate = self
        web.uiDelegate = self
        window = NSWindow(contentRect: NSRect(x: 0, y: 0, width: 1400, height: 950),
                          styleMask: [.titled, .closable, .miniaturizable, .resizable], backing: .buffered, defer: false)
        window.title = "Solar X-ray History"
        window.backgroundColor = .black
        window.contentView = web
        window.center()
        window.setFrameAutosaveName("main")
        window.makeKeyAndOrderFront(nil)
        NSApp.activate(ignoringOtherApps: true)
        message("Starting…")
        probe { up in
            if up { self.web.load(URLRequest(url: base)) } else { self.startServer() }
        }
    }

    // Is *our* server answering? (/api/status is checked so another app on the port isn't mistaken for it.)
    func probe(_ done: @escaping (Bool) -> Void) {
        var req = URLRequest(url: base.appendingPathComponent("api/status"))
        req.timeoutInterval = 3
        URLSession.shared.dataTask(with: req) { data, _, _ in
            let ok = data.flatMap { try? JSONSerialization.jsonObject(with: $0) as? [String: Any] }?["progress"] != nil
            DispatchQueue.main.async { done(ok) }
        }.resume()
    }

    func startServer() {
        FileManager.default.createFile(atPath: logURL.path, contents: nil)
        let p = Process()
        p.executableURL = project.appendingPathComponent("run.sh")
        p.currentDirectoryURL = project
        var env = ProcessInfo.processInfo.environment
        env["NO_OPEN"] = "1"; env["PORT"] = "\(port)"; env["HOST"] = "127.0.0.1"
        env["PATH"] = "/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin"
        p.environment = env
        if let log = try? FileHandle(forWritingTo: logURL) { p.standardOutput = log; p.standardError = log }
        do { try p.run() } catch {
            return message("Couldn't start the server from \(project.path): \(error.localizedDescription)")
        }
        server = p
        wait(until: Date().addingTimeInterval(120))
    }

    func wait(until deadline: Date) {
        probe { up in
            if up { self.web.load(URLRequest(url: base)); return }
            if self.server?.isRunning == false || Date() > deadline {
                let log = (try? String(contentsOf: logURL, encoding: .utf8)) ?? ""
                return self.message("The server didn't start. End of \(logURL.path):\n\n" + log.suffix(1500))
            }
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.4) { self.wait(until: deadline) }
        }
    }

    func message(_ text: String) {
        let safe = text.replacingOccurrences(of: "&", with: "&amp;").replacingOccurrences(of: "<", with: "&lt;")
        web.loadHTMLString("<body style='background:#0b0f17;color:#dce3ee;font:15px -apple-system;padding:40px'><pre style='white-space:pre-wrap;font:inherit'>\(safe)</pre>", baseURL: nil)
    }

    func applicationShouldTerminateAfterLastWindowClosed(_ s: NSApplication) -> Bool { true }
    func applicationWillTerminate(_ n: Notification) { if server?.isRunning == true { server?.terminate() } }

    // Outside links go to the default browser; the CSV export becomes a file in Downloads.
    func webView(_ w: WKWebView, createWebViewWith c: WKWebViewConfiguration, for a: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        if let u = a.request.url { NSWorkspace.shared.open(u) }
        return nil
    }
    func webView(_ w: WKWebView, decidePolicyFor r: WKNavigationResponse, decisionHandler: @escaping (WKNavigationResponsePolicy) -> Void) {
        let cd = (r.response as? HTTPURLResponse)?.value(forHTTPHeaderField: "Content-Disposition") ?? ""
        decisionHandler(cd.hasPrefix("attachment") ? .download : .allow)
    }
    func webView(_ w: WKWebView, navigationResponse: WKNavigationResponse, didBecome d: WKDownload) { d.delegate = self }
    var saved: URL?
    func download(_ d: WKDownload, decideDestinationUsing r: URLResponse, suggestedFilename name: String, completionHandler: @escaping (URL?) -> Void) {
        let dir = FileManager.default.urls(for: .downloadsDirectory, in: .userDomainMask)[0]
        let n = name as NSString
        var url = dir.appendingPathComponent(name), i = 2
        while FileManager.default.fileExists(atPath: url.path) {
            url = dir.appendingPathComponent("\(n.deletingPathExtension) \(i).\(n.pathExtension)"); i += 1
        }
        saved = url
        completionHandler(url)
    }
    func downloadDidFinish(_ d: WKDownload) { if let u = saved { NSWorkspace.shared.activateFileViewerSelecting([u]) } }
    func download(_ d: WKDownload, didFailWithError e: Error, resumeData: Data?) { NSAlert(error: e).runModal() }
    func webView(_ w: WKWebView, runJavaScriptAlertPanelWithMessage m: String, initiatedByFrame f: WKFrameInfo, completionHandler: @escaping () -> Void) {
        let a = NSAlert(); a.messageText = m; a.runModal(); completionHandler()
    }

    @objc func reload() { if web.url?.host == base.host { web.reload() } else { web.load(URLRequest(url: base)) } }
    @objc func openInBrowser() { NSWorkspace.shared.open(web.url?.host == base.host ? web.url! : base) }
    @objc func zoomIn() { web.pageZoom *= 1.1 }
    @objc func zoomOut() { web.pageZoom /= 1.1 }
    @objc func zoomReset() { web.pageZoom = 1 }

    func buildMenu() {
        let bar = NSMenu()
        func menu(_ title: String, _ items: [(String, Selector, String)]) {
            let m = NSMenu(title: title), holder = NSMenuItem()
            for (t, s, k) in items { m.addItem(withTitle: t, action: s, keyEquivalent: k) }
            holder.submenu = m; bar.addItem(holder)
        }
        menu("Solar X-ray History", [("Hide", #selector(NSApplication.hide(_:)), "h"), ("Quit Solar X-ray History", #selector(NSApplication.terminate(_:)), "q")])
        menu("Edit", [("Cut", #selector(NSText.cut(_:)), "x"), ("Copy", #selector(NSText.copy(_:)), "c"),
                      ("Paste", #selector(NSText.paste(_:)), "v"), ("Select All", #selector(NSText.selectAll(_:)), "a")])
        menu("View", [("Reload", #selector(reload), "r"), ("Open in Browser", #selector(openInBrowser), "b"),
                      ("Zoom In", #selector(zoomIn), "+"), ("Zoom Out", #selector(zoomOut), "-"), ("Actual Size", #selector(zoomReset), "0")])
        menu("Window", [("Close", #selector(NSWindow.performClose(_:)), "w"), ("Minimize", #selector(NSWindow.performMiniaturize(_:)), "m")])
        NSApp.mainMenu = bar
    }
}

let app = NSApplication.shared
let delegate = App()
app.delegate = delegate
app.setActivationPolicy(.regular)
app.run()
