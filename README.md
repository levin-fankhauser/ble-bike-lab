# ble-bike-lab

Lightweight **Electron + Web Bluetooth** testing, diagnostics, and reference tool for **FTMS smart trainers** (e.g., Elite Rivo, Wahoo KICKR, Tacx) and **Zwift Ride** handlebar controllers.

This project also serves as a **verified hardware reference** for downstream training apps.

## Getting Started

```bash
npm install
npm start
```

> **Important (macOS):** Do **not** pair devices in macOS Bluetooth settings — connections are established directly via Web Bluetooth from within the app.

## Project Structure

- `main.js` – Electron main process, `select-bluetooth-device` picker bridge, and IPC writer for `ble-traffic.log`
- `preload.js` – Secure `window.bleBridge` (`contextIsolation: true`, `nodeIntegration: false`)
- `ble/ftms.js` – `window.FTMSClient` (FTMS `0x1826`, metrics parsing, live torque calculation, serialized Control Point queue)
- `ble/zwift-ride.js` – `window.ZwiftRideClient` (`0xFC82` / Legacy, `RideOn` handshake, 16-button bitmask, Field 3 analog paddles, role detection)
- `index.html`, `styles.css`, `renderer.js` – Test UI with live metrics, button/paddle visualization, auto-connect (`localStorage`), and BLE traffic sniffer

## Verified Protocol Findings

### FTMS Smart Trainer (`0x1826`)
- **`0x2AD2` (Indoor Bike Data):** Live power (`sint16`, 1 W), cadence (`uint16`, 0.5 RPM), speed (`uint16`, 0.01 km/h); torque in Nm is calculated live (`M = P / (2π · RPM / 60)`).
- **`0x2AD9` (Control Point):** Serialized write queue (`writeValueWithResponse`) for:
  - `0x00` Request Control
  - `0x07` Start / Resume
  - `0x05` Set Target Power (ERG, `sint16` LE, 1 W)
  - `0x11` Set Indoor Bike Simulation Parameters (Grade `sint16` LE, 0.01%)
  - `0x04` Set Target Resistance Level (`uint8`, 0.1 resolution; support depends on manufacturer)
- **`0x2AD6` / `0x2AD8`:** Optional resistance and power ranges.

### Zwift Ride (`0xFC82` / Legacy `00000001-19ca-4651-86e5-fa29dcdd09d1`)
- **Handshake:** `"RideOn"` (UTF-8) to Sync RX (`00000003-...`), acknowledgement starts with `"RideOn"`.
- **Single-Master Connection:** The **left controller (master)** reports **4 analog channels** (`Loc 0..3`) and automatically forwards buttons and paddles from the right side. The **right controller (slave)** only reports **2 analog channels** (`Loc 0..1`).
- **Auto-Connect & Fallback:** Persisted `masterId` / `slaveId` in `localStorage` (`bleBikeLab.zwiftRide.*`), automatic role detection on the first `0x23` packet, 1-click switch to master on role mismatch, and a 3-second timeout for manual fallback to the right controller.
- **`0x23` (RideKeyPadStatus, Protobuf):**
  - Field `1` (Varint): Active-low bitmask (`0` = pressed, `1` = released), verified 16 buttons:
    - Left D-Pad: `LEFT=0x00001`, `UP=0x00002`, `RIGHT=0x00004`, `DOWN=0x00008`
    - Right ABYZ: `A=0x00010`, `B=0x00020`, `Y=0x00040`, `Z=0x00080`
    - Left Paddles/Aux: `SHFT_UP_L=0x00100`, `SHFT_DN_L=0x00200`, `POWERUP_L=0x00400`, `ONOFF_L=0x00800`
    - Right Paddles/Aux: `SHFT_UP_R=0x01000`, `SHFT_DN_R=0x02000`, `POWERUP_R=0x04000`, `ONOFF_R=0x08000`
  - **Repeated Field `3` (`0x1A`, length-delimited):** Directly `RideAnalogKeyPress` (`08 <loc> 10 <zigzag sint32>`), value range `-100..+100` (`Loc 0` = left orange paddle, `Loc 1` = right orange paddle).
- **`0x15`:** 1-byte keepalive heartbeat (approx. 1 Hz).
- **`0x19`:** Battery level as Protobuf Field `2` (Varint `0..100`%).

## BLE Traffic Sniffer

In the lower log area, clicking **"Traffic-Sniffer starten"** (Start Traffic Sniffer) records all raw BLE traffic including extra characteristics and markers to `ble-traffic.log` (excluded by `.gitignore` via `*.log`).
