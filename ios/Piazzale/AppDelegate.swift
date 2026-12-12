import UIKit

@main
final class AppDelegate: UIResponder, UIApplicationDelegate {
    func application(_ application: UIApplication, configurationForConnecting sessione: UISceneSession,
                     options: UIScene.ConnectionOptions) -> UISceneConfiguration {
        UISceneConfiguration(name: "Default", sessionRole: sessione.role)
    }
}

/// Una sola finestra con lo schermo del gestionale. Da qui arrivano anche i link del sito aperti da fuori
/// (il pulsante «Conferma» dell'email) e la scorciatoia «Cambia server» tenendo premuta l'icona.
final class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    static let scorciatoiaServer = "it.lostar.piazzale.cambia-server"

    var window: UIWindow?
    private let schermo = Schermo()

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options: UIScene.ConnectionOptions) {
        guard let scenaFinestra = scene as? UIWindowScene else { return }
        let finestra = UIWindow(windowScene: scenaFinestra)
        finestra.rootViewController = schermo
        finestra.makeKeyAndVisible()
        window = finestra

        let link = options.userActivities.first { $0.activityType == NSUserActivityTypeBrowsingWeb }?.webpageURL
        schermo.avvia(link: link, cambiaServer: options.shortcutItem?.type == Self.scorciatoiaServer)
    }

    func scene(_ scene: UIScene, continue attivita: NSUserActivity) {
        guard attivita.activityType == NSUserActivityTypeBrowsingWeb, let link = attivita.webpageURL else { return }
        schermo.apriLink(link)
    }

    func windowScene(_ scena: UIWindowScene, performActionFor scorciatoia: UIApplicationShortcutItem,
                     completionHandler: @escaping (Bool) -> Void) {
        let nostra = scorciatoia.type == Self.scorciatoiaServer
        if nostra { schermo.mostraImpostazioni("Indirizzo del server di Piazzale.") }
        completionHandler(nostra)
    }
}
