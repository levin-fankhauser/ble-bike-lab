(function () {
  "use strict";

  const FTMS_SERVICE = 0x1826;
  const CHAR_INDOOR_BIKE_DATA = 0x2ad2;
  const CHAR_CONTROL_POINT = 0x2ad9;
  const CHAR_MACHINE_STATUS = 0x2ada;
  const CHAR_SUPPORTED_RESISTANCE_RANGE = 0x2ad6;
  const CHAR_SUPPORTED_POWER_RANGE = 0x2ad8;

  const CONTROL_OPCODES = {
    0x00: "Request Control",
    0x01: "Reset",
    0x03: "Set Target Inclination",
    0x04: "Set Target Resistance Level",
    0x05: "Set Target Power",
    0x07: "Start or Resume",
    0x08: "Stop or Pause",
    0x11: "Set Indoor Bike Simulation",
  };

  const CONTROL_RESULT_CODES = {
    0x01: "Success",
    0x02: "Op Code Not Supported",
    0x03: "Invalid Parameter",
    0x04: "Operation Failed",
    0x05: "Control Not Permitted",
  };

  function toHex(bufferOrView) {
    const bytes =
      bufferOrView instanceof DataView
        ? new Uint8Array(bufferOrView.buffer, bufferOrView.byteOffset, bufferOrView.byteLength)
        : new Uint8Array(bufferOrView);
    return Array.from(bytes, (b) => b.toString(16).padStart(2, "0").toUpperCase()).join(" ");
  }

  class FTMSClient {
    constructor(callbacks = {}) {
      this.onMetrics = callbacks.onMetrics || (() => {});
      this.onStatus = callbacks.onStatus || (() => {});
      this.onLog = callbacks.onLog || (() => {});
      this.onCapabilities = callbacks.onCapabilities || (() => {});

      this.device = null;
      this.server = null;
      this.service = null;
      this.bikeDataChar = null;
      this.controlPointChar = null;
      this.machineStatusChar = null;

      this._controlQueue = Promise.resolve();
      this._onDisconnectedBound = this._handleDisconnected.bind(this);
      this._onBikeDataBound = this._handleBikeData.bind(this);
      this._onControlResponseBound = this._handleControlResponse.bind(this);
      this._onMachineStatusBound = this._handleMachineStatus.bind(this);
    }

    static parseIndoorBikeData(dataView) {
      const len = dataView.byteLength;
      if (len < 2) {
        return {
          speedKmh: null,
          cadenceRpm: null,
          resistanceLevel: null,
          powerWatts: null,
          heartRateBpm: null,
          torqueNm: 0,
        };
      }

      const flags = dataView.getUint16(0, true);
      let offset = 2;

      let speedKmh = null;
      let cadenceRpm = null;
      let resistanceLevel = null;
      let powerWatts = null;
      let heartRateBpm = null;

      // Bit 0: More Data (0 = Instantaneous Speed present, 1 = omitted)
      if ((flags & 0x0001) === 0 && offset + 2 <= len) {
        speedKmh = dataView.getUint16(offset, true) * 0.01;
        offset += 2;
      }
      // Bit 1: Average Speed present
      if ((flags & 0x0002) !== 0 && offset + 2 <= len) {
        offset += 2;
      }
      // Bit 2: Instantaneous Cadence present (0.5 rpm resolution)
      if ((flags & 0x0004) !== 0 && offset + 2 <= len) {
        cadenceRpm = dataView.getUint16(offset, true) * 0.5;
        offset += 2;
      }
      // Bit 3: Average Cadence present
      if ((flags & 0x0008) !== 0 && offset + 2 <= len) {
        offset += 2;
      }
      // Bit 4: Total Distance present (uint24 = 3 bytes)
      if ((flags & 0x0010) !== 0 && offset + 3 <= len) {
        offset += 3;
      }
      // Bit 5: Resistance Level present (sint16)
      if ((flags & 0x0020) !== 0 && offset + 2 <= len) {
        resistanceLevel = dataView.getInt16(offset, true);
        offset += 2;
      }
      // Bit 6: Instantaneous Power present (sint16, 1 W)
      if ((flags & 0x0040) !== 0 && offset + 2 <= len) {
        powerWatts = dataView.getInt16(offset, true);
        offset += 2;
      }
      // Bit 7: Average Power present
      if ((flags & 0x0080) !== 0 && offset + 2 <= len) {
        offset += 2;
      }
      // Bit 8: Expended Energy present (Total uint16 + Hourly uint16 + Minute uint8 = 5 bytes)
      if ((flags & 0x0100) !== 0 && offset + 5 <= len) {
        offset += 5;
      }
      // Bit 9: Heart Rate present (uint8)
      if ((flags & 0x0200) !== 0 && offset + 1 <= len) {
        heartRateBpm = dataView.getUint8(offset);
        offset += 1;
      }

      const torqueNm =
        powerWatts !== null && cadenceRpm !== null && cadenceRpm > 0
          ? powerWatts / (2 * Math.PI * (cadenceRpm / 60))
          : 0;

      return {
        speedKmh,
        cadenceRpm,
        resistanceLevel,
        powerWatts,
        heartRateBpm,
        torqueNm,
      };
    }

    get isConnected() {
      return Boolean(this.device && this.device.gatt && this.device.gatt.connected);
    }

    async connect() {
      this._emitStatus("scanning", "Suche nach FTMS-Trainer...");
      this.onLog("info", "[FTMS] Starte BLE-Gerätesuche...");

      const device = await navigator.bluetooth.requestDevice({
        acceptAllDevices: true,
        optionalServices: [FTMS_SERVICE, 0x1818, 0x180d],
      });

      this.device = device;
      this.device.addEventListener("gattserverdisconnected", this._onDisconnectedBound);

      const deviceName = device.name || "Unbekannter Trainer";
      this._emitStatus("connecting", `Verbinde mit ${deviceName}...`, deviceName);
      this.onLog("info", `[FTMS] Verbinde GATT mit "${deviceName}"...`);

      this.server = await device.gatt.connect();

      try {
        this.service = await this.server.getPrimaryService(FTMS_SERVICE);
      } catch (err) {
        await this.disconnect();
        throw new Error(
          `Das gewählte Gerät "${deviceName}" unterstützt keinen FTMS-Service (0x1826).`
        );
      }

      await this._readCapabilities();

      this.bikeDataChar = await this.service.getCharacteristic(CHAR_INDOOR_BIKE_DATA);
      this.bikeDataChar.addEventListener("characteristicvaluechanged", this._onBikeDataBound);
      await this.bikeDataChar.startNotifications();
      this.onLog("info", "[FTMS] Indoor Bike Data (0x2AD2) abonniert.");

      try {
        this.machineStatusChar = await this.service.getCharacteristic(CHAR_MACHINE_STATUS);
        this.machineStatusChar.addEventListener(
          "characteristicvaluechanged",
          this._onMachineStatusBound
        );
        await this.machineStatusChar.startNotifications();
        this.onLog("info", "[FTMS] Machine Status (0x2ADA) abonniert.");
      } catch (_err) {
        this.machineStatusChar = null;
      }

      this.controlPointChar = await this.service.getCharacteristic(CHAR_CONTROL_POINT);
      this.controlPointChar.addEventListener(
        "characteristicvaluechanged",
        this._onControlResponseBound
      );
      await this.controlPointChar.startNotifications();
      this.onLog("info", "[FTMS] Control Point (0x2AD9) Indications aktiviert.");

      this._emitStatus("connected", `Verbunden: ${deviceName}`, deviceName);

      await this._enqueueControlWrite(new Uint8Array([0x00]), "Request Control (0x00)");
      await this._enqueueControlWrite(new Uint8Array([0x07]), "Start / Resume (0x07)");
    }

    async _readCapabilities() {
      const capabilities = { resistanceRange: null, powerRange: null };

      try {
        const resChar = await this.service.getCharacteristic(CHAR_SUPPORTED_RESISTANCE_RANGE);
        const view = await resChar.readValue();
        if (view.byteLength >= 6) {
          capabilities.resistanceRange = {
            min: view.getInt16(0, true) * 0.1,
            max: view.getInt16(2, true) * 0.1,
            increment: view.getUint16(4, true) * 0.1,
          };
          this.onLog(
            "info",
            `[FTMS] Unterstützter Widerstandsbereich (0x2AD6): ${capabilities.resistanceRange.min.toFixed(1)} bis ${capabilities.resistanceRange.max.toFixed(1)} (Schritt ${capabilities.resistanceRange.increment.toFixed(1)})`
          );
        }
      } catch (_err) {
        // Optional characteristic
      }

      try {
        const powChar = await this.service.getCharacteristic(CHAR_SUPPORTED_POWER_RANGE);
        const view = await powChar.readValue();
        if (view.byteLength >= 6) {
          capabilities.powerRange = {
            min: view.getInt16(0, true),
            max: view.getInt16(2, true),
            increment: view.getUint16(4, true),
          };
          this.onLog(
            "info",
            `[FTMS] Unterstützter Leistungsbereich (0x2AD8): ${capabilities.powerRange.min} W bis ${capabilities.powerRange.max} W (Schritt ${capabilities.powerRange.increment} W)`
          );
        }
      } catch (_err) {
        // Optional characteristic
      }

      this.onCapabilities(capabilities);
    }

    async setTargetPower(watts) {
      const clamped = Math.max(0, Math.min(2500, Math.round(Number(watts) || 0)));
      const buf = new ArrayBuffer(3);
      const view = new DataView(buf);
      view.setUint8(0, 0x05);
      view.setInt16(1, clamped, true);
      return this._enqueueControlWrite(new Uint8Array(buf), `ERG Target Power: ${clamped} W`);
    }

    async setResistanceLevel(level) {
      const scaled = Math.max(0, Math.min(250, Math.round((Number(level) || 0) * 10)));
      const payload = new Uint8Array([0x04, scaled]);
      return this._enqueueControlWrite(
        payload,
        `Resistance Level: ${(scaled / 10).toFixed(1)} (raw ${scaled})`
      );
    }

    async setSimulationGrade(gradePercent) {
      const clampedGrade = Math.max(-20, Math.min(25, Number(gradePercent) || 0));
      const gradeRaw = Math.round(clampedGrade * 100);
      const buf = new ArrayBuffer(7);
      const view = new DataView(buf);
      view.setUint8(0, 0x11);
      view.setInt16(1, 0, true); // Wind speed: 0 mm/s
      view.setInt16(3, gradeRaw, true); // Grade: 0.01 %
      view.setUint8(5, 40); // Crr = 0.0040
      view.setUint8(6, 51); // Cw = 0.51 kg/m
      return this._enqueueControlWrite(
        new Uint8Array(buf),
        `Simulation Grade: ${clampedGrade.toFixed(1)} %`
      );
    }

    _enqueueControlWrite(bytes, label) {
      const task = async () => {
        if (!this.controlPointChar || !this.isConnected) {
          throw new Error("Trainer nicht verbunden.");
        }
        this.onLog("tx", `[FTMS TX] ${label} -> ${toHex(bytes)}`);
        if (typeof this.controlPointChar.writeValueWithResponse === "function") {
          await this.controlPointChar.writeValueWithResponse(bytes);
        } else {
          await this.controlPointChar.writeValue(bytes);
        }
      };

      this._controlQueue = this._controlQueue.then(task, task);
      return this._controlQueue;
    }

    _handleBikeData(event) {
      const metrics = FTMSClient.parseIndoorBikeData(event.target.value);
      this.onMetrics(metrics);
    }

    _handleControlResponse(event) {
      const view = event.target.value;
      const hex = toHex(view);
      if (view.byteLength >= 3 && view.getUint8(0) === 0x80) {
        const reqOpcode = view.getUint8(1);
        const resultCode = view.getUint8(2);
        const opName = CONTROL_OPCODES[reqOpcode] || `0x${reqOpcode.toString(16).padStart(2, "0")}`;
        const resName =
          CONTROL_RESULT_CODES[resultCode] || `Code 0x${resultCode.toString(16).padStart(2, "0")}`;
        const level = resultCode === 0x01 ? "info" : "warn";
        this.onLog(level, `[FTMS ACK] ${opName} -> ${resName} (${hex})`);
      } else {
        this.onLog("rx", `[FTMS Control RX] ${hex}`);
      }
    }

    _handleMachineStatus(event) {
      this.onLog("rx", `[FTMS Status 0x2ADA] ${toHex(event.target.value)}`);
    }

    _handleDisconnected() {
      this._cleanupListeners();
      this._emitStatus("disconnected", "Verbindung getrennt");
      this.onLog("warn", "[FTMS] Verbindung zum Trainer getrennt.");
    }

    _cleanupListeners() {
      if (this.bikeDataChar) {
        this.bikeDataChar.removeEventListener("characteristicvaluechanged", this._onBikeDataBound);
        this.bikeDataChar = null;
      }
      if (this.controlPointChar) {
        this.controlPointChar.removeEventListener(
          "characteristicvaluechanged",
          this._onControlResponseBound
        );
        this.controlPointChar = null;
      }
      if (this.machineStatusChar) {
        this.machineStatusChar.removeEventListener(
          "characteristicvaluechanged",
          this._onMachineStatusBound
        );
        this.machineStatusChar = null;
      }
      if (this.device) {
        this.device.removeEventListener("gattserverdisconnected", this._onDisconnectedBound);
      }
      this.service = null;
      this.server = null;
    }

    async disconnect() {
      const device = this.device;
      this._cleanupListeners();
      this.device = null;
      if (device && device.gatt && device.gatt.connected) {
        device.gatt.disconnect();
      }
      this._emitStatus("disconnected", "Getrennt");
    }

    _emitStatus(state, message, deviceName = "") {
      this.onStatus({ state, message, deviceName });
    }
  }

  window.FTMSClient = FTMSClient;
})();
