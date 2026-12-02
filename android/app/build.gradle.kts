plugins {
    id("com.android.application")
}

// Indirizzo con cui l'app parte (si può cambiare dall'app inquadrando un QR).
// Si passa alla compilazione: ./gradlew assembleRelease -Ppiazzale.indirizzo=https://miopiazzale.it
val indirizzo = (findProperty("piazzale.indirizzo") as String?)?.trimEnd('/') ?: ""
val hostServer = indirizzo.substringAfter("://").substringBefore('/').substringBefore(':').ifEmpty { "miopiazzale.it" }

// Chiave per l'APK pubblica: fuori dal repository, in ~/.gradle/gradle.properties (vedi README).
// Senza queste voci si compila solo la versione di prova, firmata con la chiave di debug del Mac.
val chiave = (findProperty("PIAZZALE_KEYSTORE") as String?)?.let { file(it) }

// -Ppiazzale.chrome=true: l'app apre il gestionale in una scheda di Chrome invece che nella finestra web interna
// (stesso motore, password e cookie di Chrome). Per quando la finestra interna dà problemi su un telefono.
val chrome = (findProperty("piazzale.chrome") as String?) == "true"

android {
    namespace = "it.lostar.piazzale"
    compileSdk = 36

    defaultConfig {
        applicationId = "it.lostar.piazzale"
        minSdk = 26
        targetSdk = 36
        versionCode = 3
        versionName = if (chrome) "1.0-chrome" else "1.0"
        buildConfigField("String", "INDIRIZZO", "\"$indirizzo\"")
        buildConfigField("boolean", "CHROME", "$chrome")
        manifestPlaceholders["hostServer"] = hostServer
    }

    signingConfigs {
        if (chiave != null) {
            create("pubblica") {
                storeFile = chiave
                storePassword = findProperty("PIAZZALE_KEYSTORE_PASSWORD") as String
                keyAlias = findProperty("PIAZZALE_KEY_ALIAS") as String
                keyPassword = findProperty("PIAZZALE_KEY_PASSWORD") as String
            }
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            signingConfig = if (chiave != null) signingConfigs.getByName("pubblica") else null
        }
    }

    buildFeatures {
        buildConfig = true
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}

dependencies {
    implementation("androidx.core:core:1.17.0")
    implementation("androidx.webkit:webkit:1.14.0")
    // Lettore QR di Google Play Services: niente permesso fotocamera, schermata già fatta
    implementation("com.google.android.gms:play-services-code-scanner:16.1.0")
}
