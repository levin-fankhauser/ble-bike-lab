# HANDOFF: Radball Indoor-Trainings-App (Fachliche Spezifikation)

## 1. Projektübersicht & Zielsetzung

Entwicklung einer Desktop-Anwendung für hochspezifisches Indoor-Training im **Radball** (Spielzeit: 2 × 7 Minuten).  
Da Standard-Plattformen (z. B. Zwift) auf klassischen Radsport ausgelegt sind, fokussiert sich diese App auf die entscheidenden Radball-Anforderungen:

- **Antriebskraft (Drehmoment)** aus sehr niedrigen Trittfrequenzen.
- **Wiederholte Maximalbelastungen (Repeated Sprint Ability)** und **Laktattoleranz**.
- **Aerobe Basisausdauer** zur schnellen Regeneration zwischen Sprints und Turnierspielen.

> **Hinweis:** **Teil 1** (Kapitel 1–4) beschreibt die fachlichen Features und Domänenlogik. **Teil 2** (Kapitel 5–10) dokumentiert den Ziel-Tech-Stack, die empfohlene Architektur sowie alle **an echter Hardware verifizierten BLE-Protokolle** aus dem Referenzprojekt **`ble-bike-lab (/Users/levin/dev/personal/ble-bike-lab)`**.

---

## 2. Hardware-Kontext (Fachliche Schnittstellen)

- **Smart-Trainer (Elite Rivo):** Steuerung im ERG-Modus (Zielleistung) sowie im Widerstands-/Steigungsmodus (Resistance/Slope). Auslesen von Live-Leistung (Watt) und Trittfrequenz (RPM).
- **Bike / Eingabegerät (Zwift Ride):** Singlespeed-Setup ohne mechanische Schaltung. Die Lenker-Buttons dienen als Eingabegerät für virtuelles Schalten und Schnellzugriffe.
- **Herzfrequenzsensor:** Auslesen der Live-Herzfrequenz (BPM).
- **Optional:** Concept2 Rudergerät (PM5).

---

## 3. Kernfeatures (Core / MVP)

### 3.1 Trainer-Steuerung & Virtuelles Schalten

- **Automatischer Modus-Wechsel (ERG ↔ Resistance/Slope):**
  - Warm-up, Ausdauerblöcke und Pausen laufen im **ERG-Modus**.
  - **2–3 Sekunden vor einem Sprint** schaltet die App automatisch in den **Resistance- oder Steigungsmodus** (definierter fester Widerstand), damit der Trainer bei plötzlichen Antritten nicht verzögert oder blockiert.
  - Nach Abschluss des Sprints erfolgt der automatische Rückwechsel in den ERG-Modus.
- **Custom Virtual Shifting:**
  - Mapping der Zwift-Ride-Lenkerbuttons auf frei konfigurierbare virtuelle Gangstufen (Widerstands-/Steigungssprünge).
- **Sprint-Makro-Taste:**
  - Ein definierter Button am Lenker springt mit **einem Klick** direkt auf den hinterlegten schweren Antrittsgang.
  - Ein weiterer Klick setzt den Widerstand sofort wieder auf den lockeren Rollgang zurück.

### 3.2 Trainings-Modi & Presets

#### A. Schnellkraft & Radball-spezifisch

- **Antrittstraining (Drehmoment):**
  - Geführte Serien aus niedriger Trittfrequenz (ca. 30 RPM).
  - _Standard-Preset:_ 2 Serien à 5 Sprints (6–8 Sek. All-Out), 3 Min. Satzpause, 6 Min. Serienpause.
- **Radball-Match-Simulator:**
  - Feste Spielstruktur: **2 × 7 Minuten** mit exakt **2 Minuten Halbzeitpause**.
  - _Variante Fix:_ 15 Sek. All-Out ($> 150\,\%$ FTP) / 15 Sek. lockeres Rollen ($50\,\%$ FTP).
  - _Variante Reaktiv:_ Zufällige visuelle und akustische Kommandos alle 20–45 Sek. (z. B. _„Konter!“_ = 6 Sek. All-Out Sprint; _„Zweikampf!“_ = 15 Sek. hohes Drehmoment im Sitzen).
- **Turnier-Simulation:**
  - 3 bis 4 aufeinanderfolgende Match-Blöcke (jeweils 2 × 7 Min.) mit 10–15 Min. lockeren Spielpausen dazwischen.

#### B. Ausdauer-Presets (Basis & Laktatabbau)

- **Zone 2 (Grundlagenausdauer):** 45–90 Min. konstant bei $60\text{–}75\,\%$ FTP (ERG).
- **Sweetspot:** 10 Min. Warm-up, 2 × 15 Min. oder 3 × 10 Min. bei $88\text{–}94\,\%$ FTP (5 Min. Pause dazwischen), Cool-down.
- **Over-Under:** 2–3 Blöcke à 9–12 Min. (5 Min. Blockpause). Nahtloser Wechsel im Block: 2 Min. bei $90\text{–}95\,\%$ FTP (Under) / 1 Min. bei $105\text{–}110\,\%$ FTP (Over).

#### C. Diagnostik & Eigene Workouts

- **FTP-Test-Modus:**
  - _20-Minuten-Test:_ 20 Min. Warm-up → 5 Min. All-Out Vorbelastung → 10 Min. locker → 20 Min. All-Out Test → Cool-down. Automatische Berechnung:
    $$\text{FTP} = P_{\varnothing\,20\,\text{min}} \times 0{,}95$$
  - _Ramp-Test:_ Start bei niedriger Last (z. B. 100 W), Steigerung um 15–20 W pro Minute bis Abbruch. Automatische Berechnung: $\text{FTP} \approx 75\,\%$ der letzten vollständig gehaltenen 60-Sekunden-Stufe.
  - Automatische Ableitung und Speicherung der Trainingszonen.
- **Workout-Editor & Import:**
  - Erstellen und Anpassen eigener Intervall-Vorlagen.
  - Import gängiger Workout-Formate (z. B. `.zwo`, JSON).

### 3.3 Live-HUD & Radball-Metriken

- **Belastungs-HUD:**
  - Minimalistische, kontrastreiche Vollbild-Ansicht mit sehr grossen Ziffern für Watt, Drehmoment (Nm), RPM, Herzfrequenz und Intervall-Countdown.
  - Klare **Audio-Cues** (3-2-1-Go, Modus-Wechsel, reaktive Spielkommandos).
- **Live-Drehmoment (Torque in Nm):**
  - Echtzeit-Berechnung aus Leistung ($P$ in Watt) und Trittfrequenz ($\text{RPM}$):
    $$M = \frac{P}{2\pi \cdot \frac{\text{RPM}}{60}}$$
- **Explosivitäts- & Ermüdungs-Tracking (Pro Session / Serie):**
  - **Peak Power:** Erfassung der Spitzenleistungen über 1 s, 5 s und 10 s.
  - **Time-to-Peak:** Gemessene Zeit vom Startsignal bis zum Erreichen der Maximalleistung.
  - **Fatigue Index:** Prozentualer Leistungsabfall zwischen dem ersten und dem letzten Sprint einer Serie.

### 3.4 Daten, Historie & Export

- **Lokale Historie:** Speicherung aller absolvierten Einheiten inkl. Auswertung der **Power-Duration-Curve** mit visuellem Fokus auf den radballrelevanten Bereich (**5 Sekunden bis 7 Minuten**).
- **Export:** Export einzelner Einheiten als `.fit`-Datei für externe Plattformen (Garmin Connect, Strava, Intervals.icu).

---

## 4. Optionale Erweiterung: Concept2 Rudergerät (PM5)

_Diese Features sind als optionales Modul vorgesehen und nicht zwingend für das MVP erforderlich._

- **PM5-Anbindung & Live-Daten:** Anzeige und Aufzeichnung von Watt, Pace (Zeit / 500 m), Schlagzahl (SPM) und **Drag Factor** (mit Hinweis auf den optimalen Zielbereich 120–130).
- **Koppel-Workouts (Multi-Device-Session):**
  - Durchgehende Aufzeichnung über beide Geräte in einer einzigen Session inkl. automatischem Wechsel-Timer.
  - _Standard-Preset (2 Durchgänge, 3 Min. Satzpause):_ 250 m All-Out Rudern → 15 Sek. Wechsel → 3 Min. Rolle (30 s Über-Schwelle / 30 s Schwelle) → 10 Sek. Maximalantritt.
- **Kombi-Ausdauer:**
  - Gesplittete Grundlagen-Einheit in einer Datei: 30 Min. Rolle (Zone 2) → Wechsel → 20–30 Min. Rudern (Steady State bei 18–20 SPM).
- **Reine Ruder-Presets:**
  - _10-Stroke-Max-Power:_ 6–8 Durchgänge à 10 Maximalschläge / 50 Sek. lockeres Paddeln.
  - _500-Meter-Laktattoleranz:_ 4 × 500 m mit 2:00–2:30 Min. aktiver Pause.

---

# Teil 2: Technische Architektur, Stack & Verifizierte Hardware-Erkenntnisse

## 5. Referenzprojekt & Verifizierte BLE-Protokolle (`ble-bike-lab`)

Als **verifizierte Hardware-Referenz** existiert das eigenständige Test- und Diagnose-Projekt **`ble-bike-lab`**. Dort wurden **Elite Rivo (`RIVO COG`)** und **Zwift Ride** erfolgreich unter macOS über **Electron + Web Bluetooth** getestet und entschlüsselt.

Wichtige Referenzdateien in `ble-bike-lab`:

- `main.js` – `select-bluetooth-device` IPC-Bridge & sicheres `BrowserWindow`
- `preload.js` – `contextBridge` (`contextIsolation: true`, `nodeIntegration: false`)
- `ble/ftms.js` – FTMS-Client (`0x1826`), `0x2AD2`-Parser, Drehmoment-Berechnung, serialisierte Control-Point-Queue
- `ble/zwift-ride.js` – Zwift-Ride-Client (`0xFC82` / Legacy), `"RideOn"`-Handshake, verifizierte 16-Tasten-Bitmaske, Field-3-Analoghebel, `0x15`/`0x19`-Dekoder, Master-/Slave-Erkennung
- `renderer.js` – Auto-Connect (`localStorage`), 3-s-Timeout-Fallback, 1-Klick-Master-Wechsel, BLE-Traffic-Sniffer

### 5.1 Electron Web Bluetooth & macOS-Regeln

- **Nicht in den macOS-Bluetooth-Einstellungen koppeln:** Alle BLE-Geräte werden ausschliesslich direkt aus der App über Web Bluetooth gescannt und verbunden.
- **`select-bluetooth-device` im Main-Prozess abfangen:** Electron zeigt kein natives Browser-Popup. `event.preventDefault()` auf `win.webContents.on("select-bluetooth-device", ...)` aufrufen, `deviceList` per IPC an den Renderer senden und die gewählte `deviceId` (oder `""` zum Abbrechen) an das gespeicherte `callback` zurückgeben.
- **User-Gesture-Pflicht:** Chromium/Electron erlaubt `navigator.bluetooth.requestDevice()` **nur** innerhalb einer direkten Benutzeraktion (Klick). Niemals direkt aus einem BLE-Notification-Callback heraus aufrufen (`SecurityError`) — für Gerätewechsel stattdessen einen expliziten Klick-Button im UI anbieten.
- **Sicherheit:** `contextIsolation: true`, `nodeIntegration: false` und strikte CSP einhalten.
- **WebApp-Kompatibilität (Kontext):** Web Bluetooth selbst würde auch in Chromium-Browsern (Chrome/Edge über HTTPS/`localhost`) funktionieren, jedoch ohne lautloses Auto-Connect (`select-bluetooth-device`), ohne Safari/Firefox/iOS-Support und ohne natives SQLite. Zielplattform ist daher **Electron**; durch saubere Trennung von BLE/Engine/UI und Persistenz (IPC-Repository-Interface) bleibt der Kern trotzdem modular.

### 5.2 Smart-Trainer — FTMS (`0x1826`, verifiziert an Elite Rivo)

Funktioniert grundsätzlich mit jeder modernen FTMS-Rolle (z. B. Elite Rivo, Wahoo KICKR/Core, Tacx Neo/Flux, JetBlack Victory, Saris).

#### Relevante Characteristics

| UUID     | Name                             | Richtung         | Zweck                                                    |
| -------- | -------------------------------- | ---------------- | -------------------------------------------------------- |
| `0x2AD2` | Indoor Bike Data                 | Notify           | Live-Metriken (Watt, RPM, Speed, optional HR/Resistance) |
| `0x2AD9` | Fitness Machine Control Point    | Write + Indicate | Steuerkommandos & `0x80`-Antworten (`0x01` Success)      |
| `0x2ADA` | Fitness Machine Status           | Notify           | Optionales Status-Logging                                |
| `0x2AD6` | Supported Resistance Level Range | Read             | Optional (`int16 * 0.1` min/max, `uint16 * 0.1` step)    |
| `0x2AD8` | Supported Power Range            | Read             | Optional (`int16` min/max, `uint16` step)                |

#### Parsing `0x2AD2` (Indoor Bike Data, Little Endian)

Start mit 16-Bit `flags` (Offset 0..1), danach ab Offset 2 streng in Bit-Reihenfolge:

- **Bit 0 (`0x0001` More Data):** Wenn **`0`**, folgt `Instantaneous Speed` (`uint16 * 0.01` km/h, 2 Bytes).
- **Bit 1 (`0x0002`):** Average Speed überspringen (2 Bytes).
- **Bit 2 (`0x0004`):** `Instantaneous Cadence` (`uint16 * 0.5` RPM, 2 Bytes).
- **Bit 3 (`0x0008`):** Average Cadence überspringen (2 Bytes).
- **Bit 4 (`0x0010`):** Total Distance überspringen (3 Bytes).
- **Bit 5 (`0x0020`):** `Resistance Level` (`sint16`, 2 Bytes).
- **Bit 6 (`0x0040`):** `Instantaneous Power` (`sint16`, 1 W, 2 Bytes).
- **Bit 7 (`0x0080`):** Average Power überspringen (2 Bytes).
- **Bit 8 (`0x0100`):** Expended Energy überspringen (5 Bytes).
- **Bit 9 (`0x0200`):** `Heart Rate` (`uint8`, BPM, 1 Byte) — nützlich für Sensor-Bridging (z. B. beim Elite Rivo).
- **Live-Drehmoment (Nm):** `cadenceRpm > 0 ? powerWatts / (2 * Math.PI * (cadenceRpm / 60)) : 0`.

#### Control-Point-Sequenz & Opcodes (`0x2AD9`)

1. Zuerst Indications auf `0x2AD9` aktivieren (`startNotifications()`).
2. **`0x00`** (_Request Control_) senden.
3. **`0x07`** (_Start or Resume_) senden.
4. Steuerbefehle:
   - **`0x05`** (_Set Target Power / ERG_): `[0x05, watts_lo, watts_hi]` (`sint16` LE, 1 W).
   - **`0x11`** (_Set Indoor Bike Simulation Parameters / Slope_): 7 Bytes `[0x11, wind_lo, wind_hi, grade_lo, grade_hi, crr, cw]` mit `wind = 0` (`sint16`), `grade = Math.round(gradePercent * 100)` (`sint16` LE, 0.01 %), `crr = 40` (`0.0040`), `cw = 51` (`0.51 kg/m`). **Bevorzugter Modus für Sprints und virtuelles Schalten** (zuverlässig über fast alle FTMS-Trainer).
   - **`0x04`** (_Set Target Resistance Level_): `[0x04, level]` (`uint8`, 0.1-Auflösung, `0..250` → `0.0..25.0`). Herstellerabhängig (nicht jeder Trainer unterstützt `0x04` oder dieselbe Skala → ACK prüfen).

- **WICHTIG — Serialisierte Schreib-Queue + Command-Coalescing:** BLE-GATT erlaubt keine parallelen Writes (`GATT operation already in progress`). Alle `0x2AD9`-Writes müssen in eine Promise-Queue. Beim schnellen virtuellen Schalten ausstehende gleichartige Zielbefehle ersetzen (_coalescen_), damit immer nur der neueste Zielgang an den Trainer geht.
- **Praxis-Hinweis ERG:** Bei sehr niedriger RPM erzwingt ERG hohes Drehmoment („ERG-Spirale“). Deshalb vor Antritten/Sprints automatisch **2–3 Sekunden vorher** auf Simulation/Slope (`0x11`) umschalten (siehe Abschnitt 8).
- **Picker-Prioritätsliste für FTMS-Rollen:** `rivo`, `elite`, `kickr`, `wahoo`, `tacx`, `neo`, `flux`, `jetblack`, `saris`.

### 5.3 Zwift Ride Controller (`0xFC82` / Legacy `00000001-19ca-4651-86e5-fa29dcdd09d1`)

- **Primärservice:** `0xFC82`, Fallback auf `00000001-19ca-4651-86e5-fa29dcdd09d1`.
- **Characteristics:**
  - Async (Notify): `00000002-19ca-4651-86e5-fa29dcdd09d1`
  - Sync RX (Write / WriteWithoutResponse): `00000003-19ca-4651-86e5-fa29dcdd09d1`
  - Sync TX (Indicate / Notify): `00000004-19ca-4651-86e5-fa29dcdd09d1`
- **Handshake:** Zuerst Notifications/Indications auf Async & Sync TX starten, dann UTF-8 `"RideOn"` auf Sync RX schreiben. Bestätigung beginnt mit ASCII `"RideOn"`.

#### Verifizierte 16-Tasten-Bitmaske (`0x23`, Protobuf Field `1` Varint, **Active-Low**: `0` = gedrückt, `1` = losgelassen)

> **Achtung:** Diese im echten Gerätetest über `ble-bike-lab` verifizierte Maske ist in vier sauberen 4-Bit-Blöcken organisiert und **weicht von älteren Online-Dokus ab** (dort waren u. a. `SHFT_UP`, `SHFT_DN`, `POWERUP` und `ONOFF` verschoben).

| ID          | Physische Taste                | Hex-Maske | Seite  |
| ----------- | ------------------------------ | --------- | ------ |
| `LEFT`      | Steuerkreuz ◀                  | `0x00001` | Links  |
| `UP`        | Steuerkreuz ▲                  | `0x00002` | Links  |
| `RIGHT`     | Steuerkreuz ▶                  | `0x00004` | Links  |
| `DOWN`      | Steuerkreuz ▼                  | `0x00008` | Links  |
| `A`         | Aktionstaste A                 | `0x00010` | Rechts |
| `B`         | Aktionstaste B                 | `0x00020` | Rechts |
| `Y`         | Aktionstaste Y                 | `0x00040` | Rechts |
| `Z`         | Aktionstaste Z                 | `0x00080` | Rechts |
| `SHFT_UP_L` | Obere schwarze Wippe am Hebel  | `0x00100` | Links  |
| `SHFT_DN_L` | Untere schwarze Wippe am Hebel | `0x00200` | Links  |
| `POWERUP_L` | Kleiner oranger Knopf unten    | `0x00400` | Links  |
| `ONOFF_L`   | Zwift-Logo-Taste (Ein/Aus)     | `0x00800` | Links  |
| `SHFT_UP_R` | Obere schwarze Wippe am Hebel  | `0x01000` | Rechts |
| `SHFT_DN_R` | Untere schwarze Wippe am Hebel | `0x02000` | Rechts |
| `POWERUP_R` | Kleiner oranger Knopf unten    | `0x04000` | Rechts |
| `ONOFF_R`   | Zwift-Logo-Taste (Ein/Aus)     | `0x08000` | Rechts |

#### Grosse orange Brems-/Lenkhebel (Analogwerte in `0x23`)

> **Kritische Erkenntnis aus `ble-traffic.log`:** Die Analoghebel werden bei dieser Firmware **nicht** als verschachteltes Field `2` (`0x12`, `RideAnalogKeyGroup`) gesendet, sondern als **wiederholtes Field `3` (`0x1A`, length-delimited)** direkt mit `RideAnalogKeyPress` (`08 <location> 10 <zigzag sint32>`). Zur Robustheit weiterhin Field `2` als Fallback unterstützen.

- **ZigZag-Dekodierung (`sint32`):** `(n >>> 1) ^ -(n & 1)` (Wertebereich **`-100` bis `+100`**, neutral `0`).
- **`Loc 0`:** Linker oranger Hebel (`-100` = `C7 01`, `+100` = `C8 01`).
- **`Loc 1`:** Rechter oranger Hebel (`-100` = `C7 01`, `+100` = `C8 01`).
- **`Loc 2`, `Loc 3`:** Ungenutzt (`0`).

#### Weitere Opcodes

- **`0x15`:** 1-Byte Keepalive-Heartbeat (ca. 1 Hz).
- **`0x19`:** Akkustand als Protobuf Field `2` (Varint `0..100` %). Optional zusätzlich BLE Battery Service `0x180F` / `0x2A19` auslesen.

#### Single-Master-Verbindung, Auto-Connect & Fallback

- **Master (Links)** sendet **4 Analog-Kanäle** (`Loc 0..3`) und leitet alle Tasten sowie den Analoghebel der rechten Seite automatisch mit weiter (keine Doppel-Events, 1 BLE-Slot weniger!).
- **Slave (Rechts)** sendet nur **2 Analog-Kanäle** (`Loc 0..1`).
- **Auto-Connect-UX (in `ble-bike-lab` bewährt):**
  - Gespeicherte `masterId` und `slaveId` (sowie `trainerId`) in SQLite `settings` ablegen.
  - Beim Verbinden wird die gespeicherte `masterId` automatisch selektiert (ohne sichtbares Popup).
  - Nach **3 Sekunden Timeout** (z. B. linker Akku leer) bleibt das Popup zur manuellen Fallback-Auswahl offen.
  - Erkennt das erste `0x23`-Paket fälschlich den Slave (`analogButtons.length <= 2`), merkt sich die App die `slaveId` und zeigt ein Banner mit **1-Klick-Button „Auf Links (Master) wechseln“** (wenn ein zweiter `Zwift Ride` sichtbar ist) bzw. einen Fallback-Hinweis (wenn nur Rechts eingeschaltet ist).

### 5.4 Herzfrequenzsensor — BLE HRS (`0x180D`)

- Standard-Characteristic **`0x2A37`** (_Heart Rate Measurement_): Bit 0 der Flags entscheidet zwischen `uint8` (`0`) und `uint16` LE (`1`) für BPM.
- **Fallback:** Wenn kein separater HR-Gurt gekoppelt ist, automatisch das HR-Feld (Bit 9) aus FTMS `0x2AD2` nutzen (z. B. über Sensor-Bridging des Elite Rivo).

---

## 6. Ziel-Tech-Stack & Projektarchitektur

### Empfohlener Stack

- **Shell / Build:** `electron-vite` (TypeScript in Main, Preload & Renderer)
- **UI:** **React** + **TypeScript** + **Tailwind CSS v4** (`@tailwindcss/vite`) + `lucide-react`
- **Charts:** `recharts` (oder performantes Canvas/SVG für Live-Power-Verlauf & 5 s–7 min Power-Duration-Curve)
- **State-Management:** `zustand` (leichtgewichtig für Live-Telemetrie, aktive Workout-Engine & UI-State)
- **Persistenz:** **SQLite (`better-sqlite3`)** + **Drizzle ORM (`drizzle-orm`, `drizzle-kit`)** im Main-Prozess
- **`.fit`-Export:** `@garmin/fitsdk` (im Main-Prozess, `dialog.showSaveDialog` zum Speichern)
- **Workout-Import:** `.zwo` (XML) & eigenes JSON-Schema
- **Audio-Cues:** Web Audio API (synthetische Beeps für 3-2-1-Go, Modus-Wechsel & reaktive Kommandos; optional `speechSynthesis` für _„Konter!“_ / _„Zweikampf!“_)

### Empfohlene Verzeichnisstruktur

```text
src/
  main/
    index.ts              # BrowserWindow, select-bluetooth-device Bridge, Lifecycle
    db/
      client.ts           # better-sqlite3 Init (userData, WAL-Mode, Migrationen)
      schema.ts           # Drizzle-Tabellen
      repositories/       # settings, mappings, workouts, sessions, ftp
    ipc/                  # Typisierte ipcMain-Handler (DB, FIT-Export, File-Import)
    export/fit-writer.ts  # @garmin/fitsdk Export (1 Hz Samples, Laps, HR, Power, Cadence)
  preload/
    index.ts              # Minimaler contextBridge (bleBridge + dbApi + exportApi)
  shared/
    types.ts              # Geteilte DTOs (RideInputId, AppAction, WorkoutDefinition, Metrics)
    protocol-constants.ts # Verifizierte FTMS- & Zwift-Ride-Konstanten
  renderer/
    ble/
      ftms-client.ts      # Queue, Coalescing, 0x2AD2 Parser, Auto-Connect
      zwift-ride-client.ts# RideOn Handshake, 16 Tasten, Field-3 Analog, Master/Slave
      hr-client.ts        # BLE HRS 0x180D / 0x2A37
      device-manager.ts   # Koordiniert Trainer + Ride + HR + Auto-Connect
    engine/
      input-mapper.ts     # Kontexte (menu/ride), Short-Press (<800 ms), Analog-Hysterese (±40/±20) -> AppAction
      virtual-shifter.ts  # Gangstufen, Grade-Offset, Sprint-Makro Toggle
      workout-engine.ts   # Driftfreier 1-Hz-Loop, Pre-Switch (ERG <-> Slope), Reaktiv-Modus
      metrics.ts          # Torque (Nm), Peak Power (1s/5s/10s), Time-to-Peak, Fatigue Index, PDC
      audio-cues.ts       # Web Audio API Signaltöne
    ui/
      App.tsx
      views/
        LiveHudView.tsx   # Minimalistisches, kontrastreiches Vollbild-Belastungs-HUD
        WorkoutsView.tsx  # Presets (Radball, Ausdauer, FTP-Tests) + Editor + Import
        HistoryView.tsx   # Sessions, PDC (5 s – 7 min Fokus), .fit-Export
        SettingsView.tsx  # Geräte, FTP/Zonen, Gangstufen, Controller-Mapping + Learn-Modus
```

### Wichtige SQLite- & Electron-Hinweise

- **`better-sqlite3` ist ein natives Modul:** Mit `@electron/rebuild` gegen die installierte Electron-ABI kompilieren (`postinstall`-Hook) und im Packaging via `asarUnpack` entpacken.
- **DB-Pfad:** `path.join(app.getPath("userData"), "radball-trainer.db")`.
- **Performance & Sicherheit:** `PRAGMA journal_mode = WAL;` und `PRAGMA foreign_keys = ON;`. Alle DB-Zugriffe strikt im **Main-Prozess** hinter typisierten IPC-Kanälen — Renderer hat keinen direkten Node-/Dateisystem-Zugriff.

---

## 7. Konfigurierbares Controller-Mapping & Virtuelles Schalten

### Einheitliche Eingangs-IDs (`RideInputId`)

Alle **16 Digital-Tasten** aus Abschnitt 5.3 plus die **4 Analog-Richtungen** der beiden orangen Hebel:

- Digital: `LEFT`, `UP`, `RIGHT`, `DOWN`, `A`, `B`, `Y`, `Z`, `SHFT_UP_L`, `SHFT_DN_L`, `POWERUP_L`, `ONOFF_L`, `SHFT_UP_R`, `SHFT_DN_R`, `POWERUP_R`, `ONOFF_R`
- Analog-Trigger (mit **Hysterese**, um Doppel-Auslöser zu verhindern: Aktiv ab `abs(val) >= 40`, erst wieder scharf ab `abs(val) <= 20`):
  - `LEVER_L_NEG`, `LEVER_L_POS` (`Loc 0`)
  - `LEVER_R_NEG`, `LEVER_R_POS` (`Loc 1`)

### Zwei Kontexte (`menu` vs. `ride`)

Die App schaltet die Tastenbelegung je nach Zustand automatisch um, damit sowohl das Training als auch die Menüführung **komplett ohne Maus/Tastatur** vom Lenker aus funktionieren:

- **`menu`-Kontext** (Startscreen, Workout-Auswahl, Pausen-Overlay, Auswertung — sichtbarer Fokus-Rahmen im UI).
- **`ride`-Kontext** (während eines laufenden Workouts oder freien Fahrens).

Mehrere `RideInputId`s dürfen auf dieselbe `AppAction` zeigen (gespeichert in `controller_mappings` pro `context`).

#### Standardbelegung `ride`-Kontext (Während der Fahrt)

| Aktion | Default-Eingänge | Verhalten |
|---|---|---|
| `GEAR_UP` | `SHFT_UP_L`, `SHFT_UP_R` | Virtuellen Gang +1 (Simulation Grade erhöhen) |
| `GEAR_DOWN` | `SHFT_DN_L`, `SHFT_DN_R` | Virtuellen Gang −1 (Simulation Grade senken) |
| `SPRINT_MACRO_TOGGLE` | `LEVER_L_NEG`, `LEVER_L_POS`, `LEVER_R_NEG`, `LEVER_R_POS` | 1× drücken → schwerer Antrittsgang; 2× → lockerer Rollgang |
| `ERG_OFFSET_UP` | `UP` | Ziel-Watt +5 W (im ERG-Modus) |
| `ERG_OFFSET_DOWN` | `DOWN` | Ziel-Watt −5 W (im ERG-Modus) |
| `SKIP_INTERVAL` | `RIGHT` | Aktuelles Intervall überspringen |
| `PREV_INTERVAL` | `LEFT` | Zum vorherigen Intervall springen |
| `PAUSE_RESUME` | `ONOFF_L`, `ONOFF_R` | **Nur bei kurzem Druck (Release `< 800 ms`)**, damit langes Drücken zum Ausschalten der Controller nichts triggert. Pausiert das Workout und öffnet das Pausen-Overlay (`menu`-Kontext: *Fortsetzen / Beenden & Speichern / Verwerfen*) |
| `TOGGLE_HUD_MODE` | `A` | Minimalistisches Vollbild-HUD ↔ Detail-/Graph-Ansicht |
| `TOGGLE_ERG_SLOPE` | `B` | Manueller Moduswechsel ERG ↔ Slope |
| `TOGGLE_MUTE` | `Y` | Audio-Cues stummschalten / aktivieren |
| `MARK_LAP` | `Z` | Manuelle Runde / Sprint-Marker setzen |

> **`POWERUP_L` und `POWERUP_R`** (kleiner oranger Knopf unten am Hebel) bleiben **standardmässig frei** und können jederzeit per „Learn“-Modus individuell belegt werden.

#### Standardbelegung `menu`-Kontext (Im Menü & Pausen-Overlay)

| Aktion | Default-Eingänge | Verhalten |
|---|---|---|
| `MENU_UP` | `UP` | Fokus nach oben |
| `MENU_DOWN` | `DOWN` | Fokus nach unten |
| `MENU_LEFT` | `LEFT` | Fokus nach links / Tab zurück |
| `MENU_RIGHT` | `RIGHT` | Fokus nach rechts / Tab vor |
| `MENU_SELECT` | `A` | Auswählen / Bestätigen / Workout starten |
| `MENU_BACK` | `B` | Zurück / Overlay schliessen |
| `PAUSE_RESUME` | `ONOFF_L`, `ONOFF_R` | Im Pausen-Overlay: Workout per kurzem Druck (`< 800 ms`) direkt fortsetzen |
| `MENU_SCROLL_UP` *(optional)* | `SHFT_UP_L`, `SHFT_UP_R` | Schnelles Scrollen / vorheriger Tab |
| `MENU_SCROLL_DOWN` *(optional)* | `SHFT_DN_L`, `SHFT_DN_R` | Schnelles Scrollen / nächster Tab |

- **„Learn“-Modus in Settings:** Zwei Tabs (**„Während der Fahrt“** & **„Im Menü“**). Nutzer klickt auf eine Aktion → _„Taste oder Hebel am Zwift Ride drücken…“_ → Input wird sofort gespeichert (`controller_mappings`) + Button **„Auf Standard zurücksetzen“**.
- **Virtuelle Gangstufen (`gear_profiles`):** Konfigurierbare Liste von Steigungswerten (`gradePercent[]`, z. B. 12–16 Gänge von `−2.0 %` bis `+14.0 %`) plus hinterlegter `sprintGearIndex` und `recoveryGearIndex` für das Sprint-Makro.

---

## 8. Workout-Engine, ERG↔Slope Pre-Switch & Metriken

- **Driftfreier Timer:** Zeitbasis über `performance.now()` (nie blind `setInterval`-Zähler addieren), 1-Hz-Sampling für Telemetrie & Aufzeichnung.
- **Automatischer Modus-Wechsel (Pre-Switch):**
  - Jeder Workout-Block besitzt `mode: "erg" | "slope" | "resistance"`.
  - Beginnt der nächste Block mit `mode: "slope"` (z. B. Sprint aus 30 RPM), schaltet die Engine **2–3 Sekunden vor Blockende** automatisch auf den konfigurierten `preSwitchGradePercent` um und gibt einen kurzen Audio-Cue (3-2-1-Go), damit der Trainer beim Antritt nicht blockiert oder nachregelt.
  - Nach Sprint-Ende erfolgt der automatische Rückwechsel auf ERG (wenn der Folgeblock `mode: "erg"` ist).
- **Reaktiver Match-Simulator:** Zufälliges Intervall (`20–45 s`) erzeugt Kommandos (_„Konter!“_ = 6 s All-Out Sprint, _„Zweikampf!“_ = 15 s hohes Drehmoment) mit starkem visuellem Vollbild-Overlay und Audio-Cue.
- **Echtzeit-Metriken (Radball-Fokus):**
  - **Drehmoment (Nm):** `M = P / (2π · RPM / 60)`.
  - **Peak Power (1 s, 5 s, 10 s):** Gleitender Mittelwert über ein Ringpuffer-Fenster während der Session / Serie.
  - **Time-to-Peak:** Zeitdifferenz vom Sprint-Startsignal bis zum Erreichen von 1-s-Peak-Power (bzw. ≥ 95 % Peak).
  - **Fatigue Index:** `((Peak_Sprint1 - Peak_SprintLast) / Peak_Sprint1) * 100` in %.
  - **Power-Duration-Curve (PDC):** Beste Durchschnittsleistung für feste Zeitfenster mit Fokus **5 s bis 7 min** (z. B. `1, 5, 10, 15, 30, 60, 120, 180, 240, 300, 420, 1200 s`).

---

## 9. SQLite / Drizzle Datenmodell

- **`settings`** (`key` PK, `value_json`, `updated_at`) – FTP, Gewicht, Audio-An/Aus, gespeicherte BLE-IDs (`trainer.deviceId`, `trainer.deviceName`, `zwiftRide.masterId`, `zwiftRide.slaveId`, `hr.deviceId`), aktives `gear_profile_id`, Pre-Switch-Dauer (Default `2.5 s`).
- **`controller_mappings`** (`id` PK, `context` (`"ride"` | `"menu"`), `action`, `input_id`, `enabled`) – kontextabhängige n:1-Zuordnung von `RideInputId` → `AppAction`.
- **`gear_profiles`** (`id` PK, `name`, `grades_json`, `sprint_gear_index`, `recovery_gear_index`).
- **`workouts`** (`id` PK, `name`, `category`, `source` (`builtin` | `custom` | `zwo` | `json`), `definition_json`, `created_at`, `updated_at`).
- **`sessions`** (`id` PK, `workout_id` nullable, `title`, `started_at`, `ended_at`, `duration_sec`, `ftp_at_time`, `avg_power`, `max_power_1s`, `max_power_5s`, `max_power_10s`, `avg_hr`, `avg_cadence`, `fatigue_index_pct`, `summary_json`).
- **`session_samples`** (`session_id` FK → `sessions.id` ON DELETE CASCADE, `elapsed_sec`, `power_w`, `cadence_rpm`, `torque_nm`, `speed_kmh`, `hr_bpm`, `mode`, `target_value`, `interval_index`, `event_tag`). Index auf `(session_id, elapsed_sec)`.
- **`ftp_history`** (`id` PK, `recorded_at`, `ftp_watts`, `source` (`20min` | `ramp` | `manual`), `session_id` nullable).

---

## 10. Empfohlener Umsetzungsplan (Meilensteine)

1. **Phase 1 — Grundgerüst & Persistenz:** `electron-vite` (React + TS + Tailwind v4), `better-sqlite3` + Drizzle + `@electron/rebuild` + IPC-Repositories + `select-bluetooth-device` Bridge.
2. **Phase 2 — Hardware-Layer & Mapping-Settings:** FTMS-Client (mit Queue & Coalescing), Zwift-Ride-Client (Master/Slave + Auto-Connect), HR-Client, konfigurierbares Button-Mapping inkl. „Learn“-Modus & virtuelle Gangstufen + Sprint-Makro.
3. **Phase 3 — Workout-Engine & Live-HUD:** Driftfreier 1-Hz-Loop, automatischer ERG↔Slope Pre-Switch, alle Built-in-Presets (Antrittstraining, Radball-Match Fix & Reaktiv, Turnier, Zone 2, Sweetspot, Over-Under, FTP-Tests), Audio-Cues, kontrastreiches Vollbild-HUD & Session-Recording in SQLite.
4. **Phase 4 — Historie, Editor & Export:** Power-Duration-Curve (5 s – 7 min Fokus), Peak Power / Time-to-Peak / Fatigue Index, `.fit`-Export (`@garmin/fitsdk`), Workout-Editor & `.zwo`/JSON-Import.
5. **Phase 5 (Optional) — Concept2 PM5:** CSAFE/PM5-BLE-Anbindung, Drag-Factor-Anzeige (120–130), Koppel-Workouts & reine Ruder-Presets gemäss Kapitel 4.
