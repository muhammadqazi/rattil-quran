// Siri and Shortcuts for Rattil Quran. Copied into the app target by plugins/with-app-intents.js.
// Each intent opens the app on one of its own links; the app does the rest.
import AppIntents
import UIKit

@available(iOS 16.0, *)
@MainActor
private func openInApp(_ link: String) async {
  guard let url = URL(string: link) else { return }
  // Give a cold launch a moment to set up its links before handing it the URL.
  try? await Task.sleep(nanoseconds: 400_000_000)
  await UIApplication.shared.open(url)
}

@available(iOS 16.0, *)
struct ContinueReadingIntent: AppIntent {
  static var title: LocalizedStringResource = "Continue Reading"
  static var description = IntentDescription("Opens the Quran where you left off.")
  static var openAppWhenRun = true

  @MainActor
  func perform() async throws -> some IntentResult {
    await openInApp("app.rattil.quran://continue")
    return .result()
  }
}

@available(iOS 16.0, *)
struct PrayerTimesIntent: AppIntent {
  static var title: LocalizedStringResource = "Prayer Times"
  static var description = IntentDescription("Shows today's prayer times and the next prayer.")
  static var openAppWhenRun = true

  @MainActor
  func perform() async throws -> some IntentResult {
    await openInApp("app.rattil.quran://prayer")
    return .result()
  }
}

@available(iOS 16.0, *)
struct QiblaIntent: AppIntent {
  static var title: LocalizedStringResource = "Find the Qibla"
  static var description = IntentDescription("Opens the Qibla compass.")
  static var openAppWhenRun = true

  @MainActor
  func perform() async throws -> some IntentResult {
    await openInApp("app.rattil.quran://qibla")
    return .result()
  }
}

/** Surahs people most often ask for by name. */
@available(iOS 16.0, *)
enum Surah: Int, AppEnum {
  case fatiha = 1, kahf = 18, yasin = 36, rahman = 55, waqiah = 56, mulk = 67

  static var typeDisplayRepresentation: TypeDisplayRepresentation = "Surah"
  static var caseDisplayRepresentations: [Surah: DisplayRepresentation] = [
    .fatiha: "Al-Fatiha",
    .kahf: "Al-Kahf",
    .yasin: "Ya-Sin",
    .rahman: "Ar-Rahman",
    .waqiah: "Al-Waqiah",
    .mulk: "Al-Mulk",
  ]
}

@available(iOS 16.0, *)
struct PlaySurahIntent: AppIntent {
  static var title: LocalizedStringResource = "Play a Surah"
  static var description = IntentDescription("Plays a surah with your chosen reciter.")
  static var openAppWhenRun = true

  @Parameter(title: "Surah", default: .mulk)
  var surah: Surah

  @MainActor
  func perform() async throws -> some IntentResult {
    await openInApp("app.rattil.quran://play?surah=\(surah.rawValue)")
    return .result()
  }
}

@available(iOS 16.0, *)
struct RattilShortcuts: AppShortcutsProvider {
  static var appShortcuts: [AppShortcut] {
    AppShortcut(
      intent: ContinueReadingIntent(),
      phrases: ["Continue reading in \(.applicationName)", "Open my Quran in \(.applicationName)"],
      shortTitle: "Continue Reading",
      systemImageName: "book"
    )
    AppShortcut(
      intent: PlaySurahIntent(),
      phrases: ["Play \(\.$surah) in \(.applicationName)", "Recite \(\.$surah) in \(.applicationName)"],
      shortTitle: "Play a Surah",
      systemImageName: "play.circle"
    )
    AppShortcut(
      intent: PrayerTimesIntent(),
      phrases: ["Prayer times in \(.applicationName)", "When is the next prayer in \(.applicationName)"],
      shortTitle: "Prayer Times",
      systemImageName: "clock"
    )
    AppShortcut(
      intent: QiblaIntent(),
      phrases: ["Find the Qibla in \(.applicationName)"],
      shortTitle: "Qibla",
      systemImageName: "location.north.circle"
    )
  }
}
