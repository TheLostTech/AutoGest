import UIKit

/// Schermata dell'indirizzo del server: al primo avvio senza indirizzo, quando il server non risponde
/// e dalla scorciatoia «Cambia server». Come quella dell'app Android.
final class Impostazioni: UIView, UITextFieldDelegate {
    var alApri: ((String) -> Void)?
    var alQr: (() -> Void)?
    var alChiudi: (() -> Void)?

    private let messaggio = UILabel()
    private let campo = UITextField()
    private let chiudi = UIButton(type: .system)

    override init(frame: CGRect) {
        super.init(frame: frame)
        backgroundColor = UIColor(named: "Sfondo")

        let titolo = UILabel()
        titolo.text = "Piazzale"
        titolo.font = .systemFont(ofSize: 34, weight: .bold)
        titolo.textColor = .white

        messaggio.numberOfLines = 0
        messaggio.font = .preferredFont(forTextStyle: .body)
        messaggio.adjustsFontForContentSizeCategory = true
        messaggio.textColor = .white

        let qr = UIButton(configuration: Self.stile(pieno: true, titolo: "Inquadra il QR del server", simbolo: "qrcode.viewfinder"))
        qr.addAction(UIAction { [weak self] _ in self?.alQr?() }, for: .touchUpInside)

        campo.placeholder = "miopiazzale.it"
        campo.borderStyle = .roundedRect
        campo.backgroundColor = .white
        campo.textColor = .black
        campo.keyboardType = .URL
        campo.textContentType = .URL
        campo.autocapitalizationType = .none
        campo.autocorrectionType = .no
        campo.returnKeyType = .go
        campo.clearButtonMode = .whileEditing
        campo.delegate = self
        campo.heightAnchor.constraint(greaterThanOrEqualToConstant: 48).isActive = true

        let apri = UIButton(configuration: Self.stile(pieno: false, titolo: "Apri", simbolo: "arrow.right.circle"))
        apri.addAction(UIAction { [weak self] _ in self?.conferma() }, for: .touchUpInside)

        var stileChiudi = UIButton.Configuration.plain()
        stileChiudi.title = "Torna al gestionale"
        stileChiudi.baseForegroundColor = .white
        chiudi.configuration = stileChiudi
        chiudi.addAction(UIAction { [weak self] _ in self?.campo.resignFirstResponder(); self?.alChiudi?() }, for: .touchUpInside)

        let colonna = UIStackView(arrangedSubviews: [titolo, messaggio, qr, campo, apri, chiudi])
        colonna.axis = .vertical
        colonna.spacing = 16
        colonna.setCustomSpacing(28, after: messaggio)
        colonna.translatesAutoresizingMaskIntoConstraints = false

        let scorre = UIScrollView()
        scorre.keyboardDismissMode = .interactive
        scorre.translatesAutoresizingMaskIntoConstraints = false
        addSubview(scorre)
        scorre.addSubview(colonna)
        let margini = scorre.contentLayoutGuide
        NSLayoutConstraint.activate([
            scorre.topAnchor.constraint(equalTo: safeAreaLayoutGuide.topAnchor),
            scorre.bottomAnchor.constraint(equalTo: keyboardLayoutGuide.topAnchor),
            scorre.leadingAnchor.constraint(equalTo: safeAreaLayoutGuide.leadingAnchor),
            scorre.trailingAnchor.constraint(equalTo: safeAreaLayoutGuide.trailingAnchor),
            colonna.topAnchor.constraint(equalTo: margini.topAnchor, constant: 48),
            colonna.bottomAnchor.constraint(equalTo: margini.bottomAnchor, constant: -24),
            colonna.centerXAnchor.constraint(equalTo: scorre.frameLayoutGuide.centerXAnchor),
            colonna.widthAnchor.constraint(equalTo: scorre.frameLayoutGuide.widthAnchor, constant: -48).withPriority(.defaultHigh),
            colonna.widthAnchor.constraint(lessThanOrEqualToConstant: 480),
        ])
    }

    required init?(coder: NSCoder) { fatalError("non usato") }

    private static func stile(pieno: Bool, titolo: String, simbolo: String) -> UIButton.Configuration {
        var c = pieno ? UIButton.Configuration.filled() : UIButton.Configuration.bordered()
        c.title = titolo
        c.image = UIImage(systemName: simbolo)
        c.imagePadding = 8
        c.buttonSize = .large
        c.cornerStyle = .medium
        c.baseBackgroundColor = pieno ? UIColor(red: 0.957, green: 0.710, blue: 0, alpha: 1) : .white
        c.baseForegroundColor = UIColor(named: "Sfondo")
        return c
    }

    func mostra(messaggio testo: String, indirizzo: String, chiudibile: Bool) {
        messaggio.text = testo
        campo.text = indirizzo.replacingOccurrences(of: "https://", with: "")
        chiudi.isHidden = !chiudibile
        isHidden = false
    }

    private func conferma() {
        campo.resignFirstResponder()
        alApri?(campo.text ?? "")
    }

    func textFieldShouldReturn(_ c: UITextField) -> Bool {
        conferma()
        return true
    }
}

private extension NSLayoutConstraint {
    func withPriority(_ p: UILayoutPriority) -> NSLayoutConstraint {
        priority = p
        return self
    }
}
