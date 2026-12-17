# Mod-Sandbox und Token-Schutz

Standardmäßig an (`settings.sandbox.enabled`, `settings.sandbox.token_protection`), je Instanz überschreibbar
(`instance.java.sandbox`: `null` = global). Code: `src-tauri/src/sandbox/`, UI: `src/features/sandbox/`.

## Sandbox (Windows: AppContainer)

- **Ein Container für alle Instanzen** (`VibeLauncher.GameSandbox`). Er darf lesen: `meta/` (Bibliotheken, Assets,
  Versionen, Natives), `java/`, `tools/` und das Java-Home der Instanz. Lokale Verbindungen sind nur nach der
  Loopback-Freigabe erlaubt. Diese gilt für den Container und muss deshalb nur einmal erteilt werden.
- **Je Instanz eine Capability-SID** (`vibeLauncherInstance<hash>`). Nur sie darf den eigenen Instanzordner und
  `instances/<id>/sandbox/` beschreiben. Instanz A kann Instanz B also nicht verändern.
- **Abgeschottetes Home:** `USERPROFILE`, `APPDATA`, `LOCALAPPDATA`, `TEMP` und `TMP` sowie `-Duser.home` und
  `-Djava.io.tmpdir` zeigen auf `instances/<id>/sandbox/{home,temp}`. Ein Mod erkennt die Sandbox an
  `INSIDE_VIBE_SANDBOX=1`.
- **Geteilte Dateien:** JARs und ZIPs ab 64 KiB können per Hardlink im Speicher liegen (`storage::store`), also
  dieselbe Datei in mehreren Instanzen und Snapshots sein. Sie bekommen deshalb eine feste DACL ohne Vererbung. Darin
  dürfen App-SIDs nur lesen. Sonst könnte eine Mod über ihre eigene JAR alle anderen Instanzen infizieren.
  Deny-Einträge helfen hier nicht: Im AppContainer heben sie eine Freigabe über eine Capability nicht auf
  (gemessen).
- Klassenpfad-Dateien bekommen bei Bedarf einzeln Leserechte, weil Hardlinks die Rechte des Ordners nicht erben.
- **Einmalige Einrichtung:** Beim ersten Start vererbt Windows die Rechte auf alle Dateien in `meta/`. Das kann
  einmalig dauern. Danach genügt ein Blick auf die DACL des Ordners.
- **Ordner auf dem Weg:** Java löst Pfade über jeden Ordner bis zum Laufwerk auf (`toRealPath`, z. B. in
  Fabric) und fragt für `Files.isWritable` das Laufwerk ab (`GetVolumeInformation`). Beides scheitert im
  AppContainer, wenn der Container diese Ordner nicht auflisten darf. Fabric startet dann gar nicht (VB-13). Der
  Launcher gibt deshalb jedem Ordner über den freigegebenen Pfaden `LIST` (`0x1000a1`: auflisten, durchqueren,
  Attribute) für den Container. Das gilt nur für diesen Ordner, ohne Vererbung, und wird per `SetFileSecurityW`
  gesetzt, damit Windows nicht den ganzen Baum durchläuft. Bei eigenen Ordnern im Profil geht das ohne Admin.
- **Einmalige Windows-Freigabe (UAC):** Für `C:\` und `C:\Users` braucht der Launcher Administratorrechte. Er
  startet sich dafür selbst erhöht (`vibe-launcher.exe --vibe-sandbox-setup <SID> <Ordner>…`,
  `windows::elevate`). In derselben Abfrage trägt er auch die Loopback-Ausnahme ein
  (`CheckNetIsolation LoopbackExempt`). Beim ersten sandboxierten Start fragt er selbst; je Ordner wird nur
  einmal gefragt (`sandbox/setup-asked.txt`). Danach geht es über Einstellungen → Sicherheit → „Einmalig
  freigeben“. Fehlt die Freigabe, startet das Spiel ohne Sandbox und mit Warnung im Log.
- **Netz:** Internet, LAN und eigene Server sind erlaubt. `localhost` geht erst nach der Windows-Freigabe.
- **Natives:** Mojangs Startargumente lassen JNA, LWJGL und Netty in `meta/natives/…` entpacken. Das ist in der
  Sandbox schreibgeschützt, deshalb werden `jna.tmpdir`, `org.lwjgl.system.SharedLibraryExtractPath` und
  `io.netty.native.workdir` auf den Temp-Ordner der Instanz umgebogen.
- **Maus:** GLFW hält die Maus mit `ClipCursor` im Fenster und zentriert sie mit `SetCursorPos`. Beides
  braucht `WINSTA_WRITEATTRIBUTES` an der Window Station, und das fehlt AppContainern (gemessen: Fehler 5). Ohne das
  Recht wandert die Maus beim Umsehen auf den nächsten Bildschirm. `windows::winsta` gibt das Recht vor jedem Start
  der Capability `vibeLauncherCursor`, die nur unsere Spielprozesse tragen. Admin ist nicht nötig. Windows baut die
  Window Station bei jeder Anmeldung neu, daher prüft der Launcher bei jedem Start und schreibt nur, wenn das Recht
  fehlt. Damit darf das Spiel auch Sitzungseinstellungen über `SystemParametersInfo` ändern, etwa das Maustempo.
  Das ist lästig, gibt aber keinen Zugriff auf Dateien oder Tokens.
- **Nie eine Paket-SID an der Window Station:** Das erste Maus-Recht (Commit `a4d0ce7`, dev-Builds vom 17.12.2026)
  ging an die Container-SID (`S-1-15-2-…`). Damit stürzte der GPU-Prozess von Chrome, Edge und Brave beim Start
  9-mal ab (`exit_code=-2147483645`, „GPU process isn't usable“), auch mit frischem Profil. Gemessen: Mit dem ACE
  stürzt jeder Browser ab, ohne das ACE läuft er. Ein Capability-ACE (`S-1-15-3-…`) stört nicht. Verwandt:
  electron/electron#51761. Der Launcher entfernt das alte ACE beim Start (`forget_legacy_acl`) und vor jedem
  Spielstart. Ohne neuen Launcher verschwindet es spätestens bei der nächsten Abmeldung.
- **Ordner-ACEs der Container-SID** (`LIST` auf `C:\`, `C:\Users`, Profil, AppData usw.) stören Chromium nicht.
  Gemessen: Edge, Brave, Chrome und VS Code (in `%LOCALAPPDATA%\Programs`) starten mit allen diesen ACEs
  fehlerfrei. Der Electron-Fehler tritt auf, wenn eine fremde Paket-SID *vererbt* auf dem Installationsordner der
  App selbst liegt. Unsere ACEs liegen nur auf den Ordnern darüber, ohne Vererbung.
- **Freigegebene Ordner:** `settings.sandbox.folders` (lesen oder lesen+schreiben). Nicht freigegeben werden
  können: Systemordner, das ganze Benutzerprofil, AppData/.ssh/.config usw., der Launcher-Datenordner. Der
  Dokumente-Ordner geht nur lesend, weil dort das PowerShell-Profil liegt.
- macOS/Linux: noch nicht umgesetzt. Das Log meldet das.

## Token-Schutz

- Das Spiel bekommt ein **Schein-Token**: Kopf und Nutzdaten des echten JWT, aber eine zufällige Signatur.
- Die Authlib wird per System-Properties (`minecraft.api.<name>.host`) auf den lokalen Proxy
  (`127.0.0.1:<port>/<host>/…`) umgelenkt. Welche Namen nötig sind, hängt von der Version ab:
  4.x auth/account/session/services, 6.x session/services, 7.x–9.x session/services/profiles, 10.x (MC 26.x)
  discovery. Fehlt eine, ignoriert die Authlib **alle** und schickt das Schein-Token direkt an Mojang. Folge:
  „Invalid session“, wie mit 1.21.11 passiert. Deshalb liest `authlib::supports` die Namen aus
  `EnvironmentParser.class` und setzt genau diese. Bei einem unbekannten Namen bleibt der Token-Schutz aus.
- Authlib 10.x: Im Discovery-Dokument werden die `uri`-Felder auf den Proxy umgeschrieben, `validUris`
  (Texturen) bleiben unverändert.
- Der Proxy ersetzt das Schein-Token in Kopfzeilen und Inhalt erst beim Weiterleiten durch das echte. Bei Bedarf
  erneuert er es vorher (`auth.online_account`).
- Er leitet nur an die Mojang-Hosts aus `http::HOSTS` weiter. Namens-, Skin- und Cape-Änderungen mit Schein-Token
  beantwortet er mit 403.
- Port und Schein-Tokens (ohne echte Tokens) stehen in `sandbox/authproxy.json`. So erreicht ein Spiel, das einen
  Launcher-Neustart überlebt, den Proxy weiterhin.
- Nicht möglich unter MC 1.16 (alte Authlib ohne `EnvironmentParser`). Nicht unterstützt: Realms (Token im Cookie)
  und Mods, die das Token direkt nutzen. In der Sandbox braucht der Token-Schutz die Loopback-Freigabe.

## Tests

- `cargo test --lib sandbox` deckt SDDL, Pfade, HTTP, Authlib-Erkennung und das Quoting ab.
- Ende-zu-Ende (echtes Java im AppContainer):
  `VIBE_TEST_JDK=<jdk> cargo test --lib sandbox::windows::e2e::java_runs_confined -- --ignored --nocapture`
- Echtes Spiel aus einem Startplan (JSON mit `root`, `meta`, `java_root`, `java`, `game`, `instance`, `args`):
  `VIBE_TEST_PLAN=<plan.json> cargo test --lib sandbox::windows::e2e::game_from_plan -- --ignored --nocapture`.
  Das ist der Test, der zählt: Einfaches Java lief in der Sandbox, Fabric nicht.
- Proxy gegen die echten Mojang-Server: `cargo test --lib authproxy::tests::live -- --ignored`
- Host-Erkennung gegen alle Authlibs im Speicher:
  `VIBE_TEST_META=<meta> cargo test --lib authlib::tests::real -- --ignored --nocapture`
- Window Station (altes Container-ACE entfernen, Capability-ACE setzen, live in dieser Sitzung):
  `cargo test --lib winsta::live -- --ignored --nocapture`
- Browser-Gegenprobe nach Änderungen an Window Station oder Profil-Ordnern: Chrome, Edge und Brave mit frischem
  Profil starten (`--user-data-dir=<leer> --enable-logging=stderr`). Im Log darf kein „GPU process exited
  unexpectedly“ stehen.
