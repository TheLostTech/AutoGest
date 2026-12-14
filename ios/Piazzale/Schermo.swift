import UIKit
import WebKit

/// Piazzale per iPhone e iPad: il gestionale web a tutto schermo, con quello che la finestra web dentro un'app
/// non fa da sola: fotocamera di Scansiona concessa solo al nostro server, stampa con AirPrint, PDF scaricati,
/// link esterni nel browser, indirizzo del server cambiato con un QR. Gemella di android/…/MainActivity.java.
final class Schermo: UIViewController {
    // window.print() dentro un'app non apre niente: lo si passa alla stampa di iOS
    private static let scriptStampa = """
        window.print = function () { window.webkit.messageHandlers.stampa.postMessage(document.title || 'Piazzale'); };
        """
    // Fuori dall'app vanno solo questi schemi (WhatsApp passa da https://wa.me)
    private static let schemiFuori: Set<String> = ["http", "https", "tel", "mailto", "sms", "facetime", "maps"]

    private var web: WKWebView!
    private let barra = UIProgressView(progressViewStyle: .bar)
    private let impostazioni = Impostazioni()
    private let prefs = UserDefaults.standard
    private var osservaProgresso: NSKeyValueObservation?
    private var scaricati: [ObjectIdentifier: URL] = [:]
    private var anteprima: UIDocumentInteractionController?
    private var avviato = false

    override var preferredStatusBarStyle: UIStatusBarStyle { .lightContent }

    // ---------- Schermo ----------

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = UIColor(named: "Sfondo")

        let config = WKWebViewConfiguration()
        config.websiteDataStore = .default()
        config.allowsInlineMediaPlayback = true          // il video di Scansiona resta nella pagina, non a tutto schermo
        config.mediaTypesRequiringUserActionForPlayback = []
        config.applicationNameForUserAgent = "Mobile/15E148 Safari/604.1 PiazzaleApp/\(Self.versione)"
        let script = WKUserScript(source: Self.scriptStampa, injectionTime: .atDocumentStart, forMainFrameOnly: true)
        config.userContentController.addUserScript(script)
        config.userContentController.add(PonteDebole(self), name: "stampa")

        web = WKWebView(frame: .zero, configuration: config)
        web.navigationDelegate = self
        web.uiDelegate = self
        web.allowsBackForwardNavigationGestures = true   // scorrere dal bordo sinistro = Indietro
        #if DEBUG
        web.isInspectable = true                          // Safari → Sviluppo, per vedere la console
        #endif

        let aggiorna = UIRefreshControl()
        aggiorna.addTarget(self, action: #selector(ricarica), for: .valueChanged)
        web.scrollView.refreshControl = aggiorna

        // Sotto la barra di stato il blu del marchio; in fondo la pagina arriva al bordo e
        // WebKit tiene la barra delle aree sopra la linea dell'iPhone (env(safe-area-inset-bottom))
        for v in [web!, barra, impostazioni] as [UIView] {
            v.translatesAutoresizingMaskIntoConstraints = false
            view.addSubview(v)
        }
        let sicura = view.safeAreaLayoutGuide
        NSLayoutConstraint.activate([
            web.topAnchor.constraint(equalTo: sicura.topAnchor),
            web.bottomAnchor.constraint(equalTo: view.bottomAnchor),
            web.leadingAnchor.constraint(equalTo: view.leadingAnchor),
            web.trailingAnchor.constraint(equalTo: view.trailingAnchor),
            barra.topAnchor.constraint(equalTo: sicura.topAnchor),
            barra.leadingAnchor.constraint(equalTo: view.leadingAnchor),
            barra.trailingAnchor.constraint(equalTo: view.trailingAnchor),
            impostazioni.topAnchor.constraint(equalTo: view.topAnchor),
            impostazioni.bottomAnchor.constraint(equalTo: view.bottomAnchor),
            impostazioni.leadingAnchor.constraint(equalTo: view.leadingAnchor),
            impostazioni.trailingAnchor.constraint(equalTo: view.trailingAnchor),
        ])
        barra.progressTintColor = UIColor(red: 0.957, green: 0.710, blue: 0, alpha: 1)   // giallo del marchio
        barra.trackTintColor = .clear
        barra.isHidden = true
        osservaProgresso = web.observe(\.estimatedProgress) { [weak self] w, _ in
            MainActor.assumeIsolated {
                guard let self else { return }
                self.barra.setProgress(Float(w.estimatedProgress), animated: true)
                self.barra.isHidden = w.estimatedProgress >= 1
            }
        }

        impostazioni.isHidden = true
        impostazioni.alApri = { [weak self] testo in self?.apriDaCampo(testo) }
        impostazioni.alQr = { [weak self] in self?.leggiQr() }
        impostazioni.alChiudi = { [weak self] in self?.impostazioni.isHidden = true }
    }

    /// Primo avvio della finestra: link arrivato da fuori, scorciatoia «Cambia server» o pagina di accesso.
    func avvia(link: URL?, cambiaServer: Bool) {
        loadViewIfNeeded()
        avviato = true
        if cambiaServer {
            mostraImpostazioni("Indirizzo del server di Piazzale.")
        } else if indirizzo.isEmpty {
            mostraImpostazioni("Benvenuto. Inquadra il QR del server di Piazzale, oppure scrivi l'indirizzo.")
        } else if let link, stessoServer(link) {
            apriLink(link)
        } else {
            apri(indirizzo)
        }
    }

    /// Link del nostro sito aperto da fuori (es. il pulsante dell'email di conferma): si apre qui dentro.
    func apriLink(_ link: URL) {
        loadViewIfNeeded()
        guard link.scheme == "https", stessoServer(link) else { return }
        impostazioni.isHidden = true
        web.load(URLRequest(url: link))
    }

    @objc private func ricarica() {
        if web.url == nil { apri(indirizzo) } else { web.reload() }
    }

    private func fineCaricamento() {
        web.scrollView.refreshControl?.endRefreshing()
    }

    // ---------- Indirizzo del server ----------

    private static var versione: String {
        Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String ?? "1.0"
    }

    /// Indirizzo con cui l'app è stata compilata (PIAZZALE_INDIRIZZO in Xcode).
    private static var indirizzoBuild: String {
        normalizza(Bundle.main.object(forInfoDictionaryKey: "PiazzaleIndirizzo") as? String) ?? ""
    }

    /// Un'app nuova con un altro indirizzo prende il suo: altrimenti chi la installa sopra la vecchia
    /// resterebbe sull'indirizzo salvato prima (es. il collegamento di prova dal Mac).
    private var indirizzo: String {
        let build = Self.indirizzoBuild
        if prefs.string(forKey: "indirizzo_build") != build {
            prefs.set(build, forKey: "indirizzo")
            prefs.set(build, forKey: "indirizzo_build")
        }
        return prefs.string(forKey: "indirizzo") ?? build
    }

    /// "miopiazzale.it", "https://miopiazzale.it/accesso" → "https://miopiazzale.it". Solo https;
    /// nella versione di sviluppo anche http://127.0.0.1:<porta>, il gestionale acceso sul Mac (simulatore).
    static func normalizza(_ testo: String?) -> String? {
        guard var t = testo?.trimmingCharacters(in: .whitespacesAndNewlines), !t.isEmpty else { return nil }
        var schema = "https"
        if t.lowercased().hasPrefix("http://") {
            #if DEBUG
            schema = "http"
            #else
            return nil
            #endif
        } else if !t.lowercased().hasPrefix("https://") {
            t = "https://" + t
        }
        guard let c = URLComponents(string: t), let host = c.host?.lowercased(), !host.isEmpty else { return nil }
        if schema == "http" && host != "127.0.0.1" && host != "localhost" { return nil }
        return schema + "://" + host + (c.port.map { ":\($0)" } ?? "")
    }

    /// Stessa origine del server impostato (schema, host e porta).
    private func stessoServer(_ u: URL?) -> Bool {
        guard let u, let schema = u.scheme?.lowercased(), let host = u.host?.lowercased() else { return false }
        return schema + "://" + host + (u.port.map { ":\($0)" } ?? "") == indirizzo
    }

    private func stessoServer(_ o: WKSecurityOrigin) -> Bool {
        indirizzo == o.protocol.lowercased() + "://" + o.host.lowercased() + (o.port == 0 ? "" : ":\(o.port)")
    }

    private static func pagamento(_ u: URL) -> Bool {
        let h = u.host?.lowercased() ?? ""
        return u.scheme == "https" && (h == "checkout.stripe.com" || h == "billing.stripe.com")
    }

    /// ?app=1: senza accesso il server porta alla pagina di accesso, non alla presentazione del sito (vedi src/proxy.ts).
    private func apri(_ base: String) {
        prefs.set(base, forKey: "indirizzo")
        impostazioni.isHidden = true
        guard let url = URL(string: base + "/?app=1") else { return }
        web.load(URLRequest(url: url))
    }

    private func apriDaCampo(_ testo: String) {
        guard let base = Self.normalizza(testo) else {
            avviso("Indirizzo non valido", "Scrivi l'indirizzo del server, per esempio miopiazzale.it")
            return
        }
        apri(base)
    }

    func mostraImpostazioni(_ testo: String) {
        loadViewIfNeeded()
        fineCaricamento()
        impostazioni.mostra(messaggio: testo, indirizzo: indirizzo, chiudibile: web.url != nil && avviato)
    }

    private func serverAssente(_ dettaglio: String) {
        mostraImpostazioni("Il server non risponde (\(dettaglio)).\n\nControlla che il telefono sia collegato a internet (Wi-Fi o dati) e tocca «Apri» per riprovare.")
    }

    private func leggiQr() {
        let lettore = LettoreQR { [weak self] testo in
            guard let self else { return }
            guard let base = Self.normalizza(testo) else {
                self.avviso("QR non valido", "Questo QR non contiene un indirizzo.")
                return
            }
            self.apri(base)
        }
        lettore.modalPresentationStyle = .fullScreen
        present(lettore, animated: true)
    }

    private func avviso(_ titolo: String, _ testo: String) {
        let a = UIAlertController(title: titolo, message: testo, preferredStyle: .alert)
        a.addAction(UIAlertAction(title: "OK", style: .default))
        (presentedViewController ?? self).present(a, animated: true)
    }

    // ---------- Fuori dall'app ----------

    private func apriFuori(_ u: URL) {
        guard Self.schemiFuori.contains(u.scheme?.lowercased() ?? "") else {
            avviso("Collegamento non supportato", u.absoluteString)
            return
        }
        UIApplication.shared.open(u)
    }

    // ---------- Stampa ----------

    fileprivate func stampa(_ titolo: String) {
        let lavoro = UIPrintInfo(dictionary: nil)
        lavoro.jobName = titolo.isEmpty ? "Piazzale" : titolo
        lavoro.outputType = .general
        let stampante = UIPrintInteractionController.shared
        stampante.printInfo = lavoro
        stampante.printFormatter = web.viewPrintFormatter()
        if traitCollection.userInterfaceIdiom == .pad {
            stampante.present(from: CGRect(x: view.bounds.midX, y: view.bounds.midY, width: 1, height: 1), in: view, animated: true)
        } else {
            stampante.present(animated: true)
        }
    }
}

// ---------- Navigazione ----------

extension Schermo: WKNavigationDelegate {
    func webView(_ w: WKWebView, decidePolicyFor azione: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        guard let u = azione.request.url else { return decisionHandler(.cancel) }
        let schema = u.scheme?.lowercased() ?? ""
        if ["about", "blob", "data"].contains(schema) { return decisionHandler(.allow) }
        // I riquadri interni delle pagine (es. Stripe) restano come sono: il controllo vale per la pagina intera
        if let riquadro = azione.targetFrame, !riquadro.isMainFrame { return decisionHandler(.allow) }
        // Dentro l'app solo il nostro server: ogni altro sito si apre fuori,
        // così nessuna pagina estranea riceve la fotocamera o la stampa
        if stessoServer(u) {
            return decisionHandler(azione.shouldPerformDownload ? .download : .allow)
        }
        // Il pagamento (Stripe Checkout e portale dell'abbonamento) resta dentro l'app, così al ritorno si è ancora qui
        if Self.pagamento(u) { return decisionHandler(.allow) }
        decisionHandler(.cancel)
        apriFuori(u)
    }

    /// La presentazione del sito, con prezzi e «Registrati gratis»: nell'app non si mostra
    static func presentazione(_ percorso: String) -> Bool {
        percorso == "/scopri" || percorso == "/gestionale-autodemolizioni"
    }

    func webView(_ w: WKWebView, didReceiveServerRedirectForProvisionalNavigation navigazione: WKNavigation!) {
        // Senza accesso il server porta alla presentazione del sito: nell'app si va direttamente alla pagina di accesso
        if let u = w.url, stessoServer(u), Self.presentazione(u.path), let accesso = URL(string: indirizzo + "/accesso") {
            w.load(URLRequest(url: accesso))
        }
    }

    func webView(_ w: WKWebView, decidePolicyFor risposta: WKNavigationResponse,
                 decisionHandler: @escaping (WKNavigationResponsePolicy) -> Void) {
        if risposta.isForMainFrame, let h = risposta.response as? HTTPURLResponse {
            // 502 e 530: risponde Cloudflare, ma il Mac dietro il collegamento è spento o il collegamento è chiuso
            if h.statusCode == 502 || h.statusCode == 530 {
                decisionHandler(.cancel)
                serverAssente("errore \(h.statusCode)")
                return
            }
            let disposizione = (h.value(forHTTPHeaderField: "Content-Disposition") ?? "").lowercased()
            if disposizione.hasPrefix("attachment") { return decisionHandler(.download) }
        }
        decisionHandler(risposta.canShowMIMEType ? .allow : .download)
    }

    func webView(_ w: WKWebView, navigationAction: WKNavigationAction, didBecome d: WKDownload) { d.delegate = self }
    func webView(_ w: WKWebView, navigationResponse: WKNavigationResponse, didBecome d: WKDownload) { d.delegate = self }

    func webView(_ w: WKWebView, didFinish navigazione: WKNavigation!) { fineCaricamento() }

    func webView(_ w: WKWebView, didFail navigazione: WKNavigation!, withError errore: Error) { fineCaricamento() }

    func webView(_ w: WKWebView, didFailProvisionalNavigation navigazione: WKNavigation!, withError errore: Error) {
        fineCaricamento()
        let e = errore as NSError
        // Annullata (nuova pagina, scaricamento, link aperto fuori): non è un errore del server
        if e.code == NSURLErrorCancelled || (e.domain == "WebKitErrorDomain" && e.code == 102) { return }
        serverAssente(e.localizedDescription)
    }

    func webViewWebContentProcessDidTerminate(_ w: WKWebView) {
        // iOS ha chiuso la pagina per liberare memoria: la si ricarica
        if w.url != nil { w.reload() } else { apri(indirizzo) }
    }
}

// ---------- Finestre, avvisi, fotocamera ----------

extension Schermo: WKUIDelegate {
    // Link con target="_blank" o window.open: il nostro server resta qui, il resto va fuori
    func webView(_ w: WKWebView, createWebViewWith config: WKWebViewConfiguration, for azione: WKNavigationAction,
                 windowFeatures: WKWindowFeatures) -> WKWebView? {
        if let u = azione.request.url {
            if stessoServer(u) || Self.pagamento(u) { w.load(azione.request) } else { apriFuori(u) }
        }
        return nil
    }

    // Fotocamera (getUserMedia) solo per Scansiona sul nostro server, mai il microfono; iOS chiede poi il suo permesso
    func webView(_ w: WKWebView, requestMediaCapturePermissionFor origine: WKSecurityOrigin, initiatedByFrame frame: WKFrameInfo,
                 type tipo: WKMediaCaptureType, decisionHandler: @escaping (WKPermissionDecision) -> Void) {
        decisionHandler(frame.isMainFrame && stessoServer(origine) && tipo == .camera ? .grant : .deny)
    }

    func webView(_ w: WKWebView, runJavaScriptAlertPanelWithMessage testo: String, initiatedByFrame frame: WKFrameInfo,
                 completionHandler: @escaping () -> Void) {
        let a = UIAlertController(title: nil, message: testo, preferredStyle: .alert)
        a.addAction(UIAlertAction(title: "OK", style: .default) { _ in completionHandler() })
        presentaOppure(a) { completionHandler() }
    }

    func webView(_ w: WKWebView, runJavaScriptConfirmPanelWithMessage testo: String, initiatedByFrame frame: WKFrameInfo,
                 completionHandler: @escaping (Bool) -> Void) {
        let a = UIAlertController(title: nil, message: testo, preferredStyle: .alert)
        a.addAction(UIAlertAction(title: "Annulla", style: .cancel) { _ in completionHandler(false) })
        a.addAction(UIAlertAction(title: "OK", style: .default) { _ in completionHandler(true) })
        presentaOppure(a) { completionHandler(false) }
    }

    func webView(_ w: WKWebView, runJavaScriptTextInputPanelWithPrompt testo: String, defaultText predefinito: String?,
                 initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (String?) -> Void) {
        let a = UIAlertController(title: nil, message: testo, preferredStyle: .alert)
        a.addTextField { $0.text = predefinito }
        a.addAction(UIAlertAction(title: "Annulla", style: .cancel) { _ in completionHandler(nil) })
        a.addAction(UIAlertAction(title: "OK", style: .default) { _ in completionHandler(a.textFields?.first?.text) })
        presentaOppure(a) { completionHandler(nil) }
    }

    /// Le finestre di conferma della pagina vanno mostrate: se c'è già altro aperto si risponde «no».
    private func presentaOppure(_ a: UIAlertController, altrimenti: @escaping () -> Void) {
        guard presentedViewController == nil, view.window != nil else { return altrimenti() }
        present(a, animated: true)
    }
}

// ---------- PDF e altri file scaricati ----------

extension Schermo: WKDownloadDelegate {
    func download(_ d: WKDownload, decideDestinationUsing risposta: URLResponse, suggestedFilename nome: String,
                  completionHandler: @escaping (URL?) -> Void) {
        let cartella = FileManager.default.temporaryDirectory.appendingPathComponent("scaricati", isDirectory: true)
        try? FileManager.default.createDirectory(at: cartella, withIntermediateDirectories: true)
        let file = cartella.appendingPathComponent(nome.isEmpty ? "documento" : nome)
        try? FileManager.default.removeItem(at: file)
        scaricati[ObjectIdentifier(d)] = file
        completionHandler(file)
    }

    func downloadDidFinish(_ d: WKDownload) {
        guard let file = scaricati.removeValue(forKey: ObjectIdentifier(d)) else { return }
        // Anteprima con il pulsante Condividi: Salva su File, AirDrop, WhatsApp, Stampa
        let a = UIDocumentInteractionController(url: file)
        a.delegate = self
        anteprima = a
        if !a.presentPreview(animated: true) {
            a.presentOptionsMenu(from: CGRect(x: view.bounds.midX, y: view.bounds.midY, width: 1, height: 1), in: view, animated: true)
        }
    }

    func download(_ d: WKDownload, didFailWithError errore: Error, resumeData: Data?) {
        scaricati.removeValue(forKey: ObjectIdentifier(d))
        avviso("Scaricamento non riuscito", errore.localizedDescription)
    }
}

extension Schermo: UIDocumentInteractionControllerDelegate {
    func documentInteractionControllerViewControllerForPreview(_ c: UIDocumentInteractionController) -> UIViewController { self }
}

// ---------- Ponte di stampa ----------

/// WKUserContentController trattiene il gestore: questo involucro evita che trattenga lo schermo.
private final class PonteDebole: NSObject, WKScriptMessageHandler {
    weak var schermo: Schermo?
    init(_ schermo: Schermo) { self.schermo = schermo }

    func userContentController(_ c: WKUserContentController, didReceive messaggio: WKScriptMessage) {
        guard let schermo, messaggio.name == "stampa", messaggio.frameInfo.isMainFrame,
              schermo.puoStampare(messaggio.frameInfo.securityOrigin) else { return }
        schermo.stampa(messaggio.body as? String ?? "Piazzale")
    }
}

extension Schermo {
    /// La stampa vale solo per il nostro server.
    fileprivate func puoStampare(_ origine: WKSecurityOrigin) -> Bool { stessoServer(origine) }
}
