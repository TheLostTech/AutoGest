import AVFoundation
import UIKit

/// Inquadra il QR stampato da scripts/piazzale-test.sh (o quello del server) e restituisce il testo.
final class LettoreQR: UIViewController, AVCaptureMetadataOutputObjectsDelegate {
    private let letto: (String) -> Void
    private let sessione = AVCaptureSession()
    private var finito = false

    init(letto: @escaping (String) -> Void) {
        self.letto = letto
        super.init(nibName: nil, bundle: nil)
    }

    required init?(coder: NSCoder) { fatalError("non usato") }

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = .black

        var stile = UIButton.Configuration.filled()
        stile.title = "Annulla"
        stile.baseBackgroundColor = .white
        stile.baseForegroundColor = .black
        stile.buttonSize = .large
        stile.cornerStyle = .capsule
        let annulla = UIButton(configuration: stile)
        annulla.addAction(UIAction { [weak self] _ in self?.chiudi(nil) }, for: .touchUpInside)
        annulla.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(annulla)
        NSLayoutConstraint.activate([
            annulla.centerXAnchor.constraint(equalTo: view.centerXAnchor),
            annulla.bottomAnchor.constraint(equalTo: view.safeAreaLayoutGuide.bottomAnchor, constant: -24),
        ])

        switch AVCaptureDevice.authorizationStatus(for: .video) {
        case .authorized:
            prepara()
        case .notDetermined:
            AVCaptureDevice.requestAccess(for: .video) { ok in
                DispatchQueue.main.async { [weak self] in ok ? self?.prepara() : self?.senzaFotocamera() }
            }
        default:
            senzaFotocamera()
        }
    }

    private func prepara() {
        guard let fotocamera = AVCaptureDevice.default(for: .video),
              let ingresso = try? AVCaptureDeviceInput(device: fotocamera),
              sessione.canAddInput(ingresso) else { return senzaFotocamera() }
        sessione.addInput(ingresso)
        let uscita = AVCaptureMetadataOutput()
        guard sessione.canAddOutput(uscita) else { return senzaFotocamera() }
        sessione.addOutput(uscita)
        uscita.setMetadataObjectsDelegate(self, queue: .main)
        uscita.metadataObjectTypes = [.qr]

        let anteprima = AVCaptureVideoPreviewLayer(session: sessione)
        anteprima.videoGravity = .resizeAspectFill
        anteprima.frame = view.layer.bounds
        view.layer.insertSublayer(anteprima, at: 0)
        let s = sessione
        DispatchQueue.global(qos: .userInitiated).async { s.startRunning() }
    }

    override func viewDidLayoutSubviews() {
        super.viewDidLayoutSubviews()
        view.layer.sublayers?.compactMap { $0 as? AVCaptureVideoPreviewLayer }.forEach { $0.frame = view.layer.bounds }
    }

    private func senzaFotocamera() {
        let a = UIAlertController(title: "Fotocamera non disponibile",
                                  message: "Scrivi l'indirizzo a mano, oppure consenti la fotocamera a Piazzale in Impostazioni.",
                                  preferredStyle: .alert)
        a.addAction(UIAlertAction(title: "OK", style: .default) { [weak self] _ in self?.chiudi(nil) })
        present(a, animated: true)
    }

    nonisolated func metadataOutput(_ output: AVCaptureMetadataOutput, didOutput oggetti: [AVMetadataObject],
                                    from connection: AVCaptureConnection) {
        let testo = (oggetti.first as? AVMetadataMachineReadableCodeObject)?.stringValue
        MainActor.assumeIsolated {
            guard let testo, !finito else { return }
            finito = true
            UINotificationFeedbackGenerator().notificationOccurred(.success)
            chiudi(testo)
        }
    }

    private func chiudi(_ testo: String?) {
        let s = sessione
        DispatchQueue.global(qos: .userInitiated).async { if s.isRunning { s.stopRunning() } }
        dismiss(animated: true) { [letto] in if let testo { letto(testo) } }
    }
}
