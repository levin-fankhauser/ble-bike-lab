(function () {
  "use strict";

  const SERVICE_FC82 = 0xfc82;
  const SERVICE_LEGACY = "00000001-19ca-4651-86e5-fa29dcdd09d1";
  const STEERING_SERVICE = "347b0001-7635-408b-8918-8ff3949ce592";
  const CHAR_ASYNC = "00000002-19ca-4651-86e5-fa29dcdd09d1";
  const CHAR_SYNC_RX = "00000003-19ca-4651-86e5-fa29dcdd09d1";
  const CHAR_SYNC_TX = "00000004-19ca-4651-86e5-fa29dcdd09d1";

  const ZWIFT_RIDE_BUTTONS = [
    { id: "UP", label: "D-Pad ▲", mask: 0x00002, group: "left" },
    { id: "LEFT", label: "D-Pad ◀", mask: 0x00001, group: "left" },
    { id: "RIGHT", label: "D-Pad ▶", mask: 0x00004, group: "left" },
    { id: "DOWN", label: "D-Pad ▼", mask: 0x00008, group: "left" },
    { id: "SHFT_UP_L", label: "Shift ▲ (L)", mask: 0x00100, group: "left" },
    { id: "SHFT_DN_L", label: "Shift ▼ (L)", mask: 0x00200, group: "left" },
    { id: "POWERUP_L", label: "PowerUp (L)", mask: 0x00400, group: "left" },
    { id: "ONOFF_L", label: "Aux/Z (L)", mask: 0x00800, group: "left" },
    { id: "A", label: "Button A", mask: 0x00010, group: "right" },
    { id: "B", label: "Button B", mask: 0x00020, group: "right" },
    { id: "Y", label: "Button Y", mask: 0x00040, group: "right" },
    { id: "Z", label: "Button Z", mask: 0x00080, group: "right" },
    { id: "SHFT_UP_R", label: "Shift ▲ (R)", mask: 0x01000, group: "right" },
    { id: "SHFT_DN_R", label: "Shift ▼ (R)", mask: 0x02000, group: "right" },
    { id: "POWERUP_R", label: "PowerUp (R)", mask: 0x04000, group: "right" },
    { id: "ONOFF_R", label: "Aux/Z (R)", mask: 0x08000, group: "right" },
  ];

  const ALL_KNOWN_MASK = ZWIFT_RIDE_BUTTONS.reduce(
    (acc, btn) => (acc | btn.mask) >>> 0,
    0,
  );

  function toHex(bytes) {
    return Array.from(bytes, (b) =>
      b.toString(16).padStart(2, "0").toUpperCase(),
    ).join(" ");
  }

  function formatProps(props) {
    if (!props) return "";
    const flags = [];
    if (props.read) flags.push("read");
    if (props.write) flags.push("write");
    if (props.writeWithoutResponse) flags.push("writeNoResp");
    if (props.notify) flags.push("notify");
    if (props.indicate) flags.push("indicate");
    return flags.join(", ");
  }

  function readVarint(bytes, startOffset) {
    let result = 0n;
    let shift = 0n;
    let offset = startOffset;

    while (offset < bytes.length) {
      const byte = BigInt(bytes[offset]);
      offset += 1;
      result |= (byte & 0x7fn) << shift;
      if ((byte & 0x80n) === 0n) {
        return { value: result, nextOffset: offset };
      }
      shift += 7n;
      if (shift > 63n) {
        throw new Error("Varint überschreitet 64 Bit");
      }
    }

    throw new Error("Unerwartetes Ende im Varint");
  }

  function skipField(bytes, offset, wireType) {
    if (wireType === 0) {
      return readVarint(bytes, offset).nextOffset;
    }
    if (wireType === 1) {
      return Math.min(bytes.length, offset + 8);
    }
    if (wireType === 2) {
      const lenInfo = readVarint(bytes, offset);
      const len = Number(lenInfo.value);
      return Math.min(bytes.length, lenInfo.nextOffset + len);
    }
    if (wireType === 5) {
      return Math.min(bytes.length, offset + 4);
    }
    return bytes.length;
  }

  function decodeZigZag32(unsignedVal) {
    const n = Number(unsignedVal & 0xffffffffn) >>> 0;
    return (n >>> 1) ^ -(n & 1);
  }

  function parseAnalogKeyPress(bytes) {
    let offset = 0;
    let location = null;
    let analogValue = null;

    while (offset < bytes.length) {
      const tag = readVarint(bytes, offset);
      offset = tag.nextOffset;
      const fieldNumber = Number(tag.value >> 3n);
      const wireType = Number(tag.value & 0x7n);

      if (fieldNumber === 1 && wireType === 0) {
        const val = readVarint(bytes, offset);
        offset = val.nextOffset;
        location = Number(val.value);
      } else if (fieldNumber === 2 && wireType === 0) {
        const val = readVarint(bytes, offset);
        offset = val.nextOffset;
        analogValue = decodeZigZag32(val.value);
      } else {
        offset = skipField(bytes, offset, wireType);
      }
    }

    return { location, analogValue };
  }

  function parseAnalogKeyGroup(bytes) {
    const items = [];
    let offset = 0;

    while (offset < bytes.length) {
      const tag = readVarint(bytes, offset);
      offset = tag.nextOffset;
      const fieldNumber = Number(tag.value >> 3n);
      const wireType = Number(tag.value & 0x7n);

      if (fieldNumber === 1 && wireType === 2) {
        const lenInfo = readVarint(bytes, offset);
        const len = Number(lenInfo.value);
        const sliceEnd = Math.min(bytes.length, lenInfo.nextOffset + len);
        const subBytes = bytes.subarray(lenInfo.nextOffset, sliceEnd);
        items.push(parseAnalogKeyPress(subBytes));
        offset = sliceEnd;
      } else {
        offset = skipField(bytes, offset, wireType);
      }
    }

    return items;
  }

  function parseRideKeyPadStatus(payloadBytes) {
    let offset = 0;
    let buttonMap = null;
    let analogButtons = [];
    const extraFields = [];

    while (offset < payloadBytes.length) {
      const tag = readVarint(payloadBytes, offset);
      offset = tag.nextOffset;
      const fieldNumber = Number(tag.value >> 3n);
      const wireType = Number(tag.value & 0x7n);

      if (fieldNumber === 1 && wireType === 0) {
        const val = readVarint(payloadBytes, offset);
        offset = val.nextOffset;
        buttonMap = Number(val.value & 0xffffffffn) >>> 0;
      } else if (fieldNumber === 2 && wireType === 2) {
        const lenInfo = readVarint(payloadBytes, offset);
        const len = Number(lenInfo.value);
        const sliceEnd = Math.min(
          payloadBytes.length,
          lenInfo.nextOffset + len,
        );
        const groupBytes = payloadBytes.subarray(lenInfo.nextOffset, sliceEnd);
        analogButtons = analogButtons.concat(parseAnalogKeyGroup(groupBytes));
        offset = sliceEnd;
      } else if (fieldNumber === 3 && wireType === 2) {
        const lenInfo = readVarint(payloadBytes, offset);
        const len = Number(lenInfo.value);
        const sliceEnd = Math.min(
          payloadBytes.length,
          lenInfo.nextOffset + len,
        );
        const pressBytes = payloadBytes.subarray(lenInfo.nextOffset, sliceEnd);
        analogButtons.push(parseAnalogKeyPress(pressBytes));
        offset = sliceEnd;
      } else {
        const fieldStart = offset;
        const fieldEnd = skipField(payloadBytes, offset, wireType);
        extraFields.push({
          fieldNumber,
          wireType,
          rawHex: toHex(payloadBytes.subarray(fieldStart, fieldEnd)),
        });
        offset = fieldEnd;
      }
    }

    return { buttonMap, analogButtons, extraFields };
  }

  function parseBatteryPacket(payloadBytes) {
    let offset = 0;

    while (offset < payloadBytes.length) {
      const tag = readVarint(payloadBytes, offset);
      offset = tag.nextOffset;
      const fieldNumber = Number(tag.value >> 3n);
      const wireType = Number(tag.value & 0x7n);

      if (fieldNumber === 2 && wireType === 0) {
        const val = readVarint(payloadBytes, offset);
        offset = val.nextOffset;
        const pct = Number(val.value);
        return pct >= 0 && pct <= 100 ? pct : null;
      } else {
        offset = skipField(payloadBytes, offset, wireType);
      }
    }

    return null;
  }

  class ZwiftRideClient {
    constructor(callbacks = {}) {
      this.logTag = callbacks.label || "Ride";
      this.onState = callbacks.onState || (() => {});
      this.onStatus = callbacks.onStatus || (() => {});
      this.onHandshake = callbacks.onHandshake || (() => {});
      this.onIdle = callbacks.onIdle || (() => {});
      this.onBattery = callbacks.onBattery || (() => {});
      this.onRole = callbacks.onRole || (() => {});
      this.onTraffic = callbacks.onTraffic || (() => {});
      this.onLog = callbacks.onLog || (() => {});

      this.verboseIdle = false;
      this.sniffAll = false;
      this.device = null;
      this.server = null;
      this.service = null;
      this.asyncChar = null;
      this.syncRxChar = null;
      this.syncTxChar = null;
      this.subscribedChars = [];

      this.idleCount = 0;
      this.handshakeCompleted = false;
      this.detectedRole = null;
      this.baselineMap = null;
      this._lastKeyPadHex = null;
      this._lastIdleHex = null;
      this._lastBatteryPct = null;
      this._lastAnalogDir = { 0: 0, 1: 0 };

      this._onDisconnectedBound = this._handleDisconnected.bind(this);
      this._onNotificationBound = this._handleNotification.bind(this);
    }

    get isConnected() {
      return Boolean(
        this.device && this.device.gatt && this.device.gatt.connected,
      );
    }

    setVerboseIdle(enabled) {
      this.verboseIdle = Boolean(enabled);
    }

    setSniffAll(enabled) {
      this.sniffAll = Boolean(enabled);
    }

    async connect() {
      this.idleCount = 0;
      this.handshakeCompleted = false;
      this.detectedRole = null;
      this.baselineMap = null;
      this._lastKeyPadHex = null;
      this._lastIdleHex = null;
      this._lastBatteryPct = null;
      this._lastAnalogDir = { 0: 0, 1: 0 };
      this.subscribedChars = [];

      this._emitStatus("scanning", "Suche nach Zwift Ride...");
      this.onLog(
        "info",
        `[${this.logTag}] Starte BLE-Gerätesuche (vorher Z-Taste drücken)...`,
      );

      const device = await navigator.bluetooth.requestDevice({
        acceptAllDevices: true,
        optionalServices: [
          SERVICE_FC82,
          SERVICE_LEGACY,
          STEERING_SERVICE,
          0x180f,
          0x180a,
          0x1812,
        ],
      });

      this.device = device;
      this.device.addEventListener(
        "gattserverdisconnected",
        this._onDisconnectedBound,
      );

      const deviceName = device.name || "Unbekannter Controller";
      this._emitStatus(
        "connecting",
        `Verbinde mit ${deviceName}...`,
        deviceName,
      );
      this.onLog(
        "info",
        `[${this.logTag}] Verbinde GATT mit "${deviceName}"...`,
      );

      this.server = await device.gatt.connect();

      let allServices = [];
      try {
        allServices = await this.server.getPrimaryServices();
      } catch (_err) {
        allServices = [];
      }

      const serviceCharsByUuid = new Map();
      for (const svc of allServices) {
        const svcUuid = svc.uuid.toLowerCase();
        this.onLog("info", `[${this.logTag}] Service gefunden: ${svcUuid}`);
        try {
          const svcChars = await svc.getCharacteristics();
          serviceCharsByUuid.set(svcUuid, svcChars);
          svcChars.forEach((c) => {
            this.onLog(
              "info",
              `[${this.logTag}]   Char ${c.uuid} (${formatProps(c.properties)})`,
            );
          });
        } catch (err) {
          this.onLog(
            "warn",
            `[${this.logTag}]   Characteristics für ${svcUuid} nicht lesbar: ${err.message || err}`,
          );
        }
      }

      let usedServiceLabel = "";
      try {
        this.service = await this.server.getPrimaryService(SERVICE_FC82);
        usedServiceLabel = "0xFC82";
      } catch (_err) {
        try {
          this.service = await this.server.getPrimaryService(SERVICE_LEGACY);
          usedServiceLabel = SERVICE_LEGACY;
        } catch (_legacyErr) {
          await this.disconnect();
          throw new Error(
            `Das Gerät "${deviceName}" hat weder Service 0xFC82 noch den Zwift-Legacy-Service.`,
          );
        }
      }

      this.onLog(
        "info",
        `[${this.logTag}] Primärservice gewählt: ${usedServiceLabel}`,
      );

      const primaryUuid = this.service.uuid.toLowerCase();
      let chars = serviceCharsByUuid.get(primaryUuid);
      if (!chars) {
        chars = await this.service.getCharacteristics();
        chars.forEach((c) => {
          this.onLog(
            "info",
            `[${this.logTag}] Characteristic ${c.uuid} (${formatProps(c.properties)})`,
          );
        });
      }

      this.asyncChar =
        chars.find((c) => c.uuid.toLowerCase() === CHAR_ASYNC) ||
        chars.find((c) => c.properties.notify && !c.properties.indicate) ||
        chars.find((c) => c.properties.notify);

      this.syncRxChar =
        chars.find((c) => c.uuid.toLowerCase() === CHAR_SYNC_RX) ||
        chars.find(
          (c) => c.properties.write || c.properties.writeWithoutResponse,
        );

      this.syncTxChar =
        chars.find((c) => c.uuid.toLowerCase() === CHAR_SYNC_TX) ||
        chars.find(
          (c) =>
            c !== this.asyncChar &&
            (c.properties.indicate || c.properties.notify),
        );

      if (!this.asyncChar || !this.syncRxChar) {
        await this.disconnect();
        throw new Error(
          "Erforderliche Zwift-Ride-Characteristics (Notify / Write) nicht gefunden.",
        );
      }

      const subscribedUuids = new Set();

      this.asyncChar.addEventListener(
        "characteristicvaluechanged",
        this._onNotificationBound,
      );
      await this.asyncChar.startNotifications();
      this.subscribedChars.push(this.asyncChar);
      subscribedUuids.add(this.asyncChar.uuid.toLowerCase());
      this.onLog(
        "info",
        `[${this.logTag}] Async-Notifications aktiv auf ${this.asyncChar.uuid}`,
      );

      if (this.syncTxChar) {
        this.syncTxChar.addEventListener(
          "characteristicvaluechanged",
          this._onNotificationBound,
        );
        await this.syncTxChar.startNotifications();
        this.subscribedChars.push(this.syncTxChar);
        subscribedUuids.add(this.syncTxChar.uuid.toLowerCase());
        this.onLog(
          "info",
          `[${this.logTag}] Sync-Indications aktiv auf ${this.syncTxChar.uuid}`,
        );
      }

      // Subscribe to all other notifiable/indicatable chars across all services for traffic sniffing
      const allExtraChars = [];
      for (const svcChars of serviceCharsByUuid.values()) {
        svcChars.forEach((c) => allExtraChars.push(c));
      }
      chars.forEach((c) => {
        if (!allExtraChars.includes(c)) allExtraChars.push(c);
      });

      for (const extraChar of allExtraChars) {
        const extraUuid = extraChar.uuid.toLowerCase();
        if (subscribedUuids.has(extraUuid)) continue;
        if (!extraChar.properties.notify && !extraChar.properties.indicate) continue;
        try {
          extraChar.addEventListener(
            "characteristicvaluechanged",
            this._onNotificationBound,
          );
          await extraChar.startNotifications();
          this.subscribedChars.push(extraChar);
          subscribedUuids.add(extraUuid);
          this.onLog(
            "info",
            `[${this.logTag}] EXTRA-Sniff aktiv auf ${extraChar.uuid}`,
          );
        } catch (_err) {
          extraChar.removeEventListener(
            "characteristicvaluechanged",
            this._onNotificationBound,
          );
        }
      }

      await this._sendHandshake();
      await this._readBatteryLevel();

      this._emitStatus("connected", `Verbunden: ${deviceName}`, deviceName);
    }

    async _sendHandshake() {
      const payload = new TextEncoder().encode("RideOn");
      this.onLog(
        "tx",
        `[${this.logTag} TX] Handshake "RideOn" -> ${toHex(payload)}`,
      );

      const props = this.syncRxChar.properties;
      if (
        props.writeWithoutResponse &&
        !props.write &&
        typeof this.syncRxChar.writeValueWithoutResponse === "function"
      ) {
        await this.syncRxChar.writeValueWithoutResponse(payload);
      } else if (typeof this.syncRxChar.writeValueWithResponse === "function") {
        try {
          await this.syncRxChar.writeValueWithResponse(payload);
        } catch (_err) {
          if (typeof this.syncRxChar.writeValueWithoutResponse === "function") {
            await this.syncRxChar.writeValueWithoutResponse(payload);
          } else {
            throw _err;
          }
        }
      } else {
        await this.syncRxChar.writeValue(payload);
      }
    }

    async _readBatteryLevel() {
      try {
        const batteryService = await this.server.getPrimaryService(0x180f);
        const batteryChar = await batteryService.getCharacteristic(0x2a19);
        const view = await batteryChar.readValue();
        if (view.byteLength >= 1) {
          const pct = view.getUint8(0);
          this.onBattery(pct);
          this.onLog("info", `[${this.logTag}] Batteriestand: ${pct}%`);
        }
      } catch (_err) {
        // Battery service optional
      }
    }

    _handleNotification(event) {
      const char = event.target;
      const charUuid = char && char.uuid ? char.uuid.toLowerCase() : "unknown";
      const view = char.value;
      const bytes = new Uint8Array(
        view.buffer,
        view.byteOffset,
        view.byteLength,
      );
      if (bytes.length === 0) return;

      const rawHex = toHex(bytes);

      this.onTraffic({
        tag: this.logTag,
        charUuid,
        rawHex,
        length: bytes.length,
      });

      if (char !== this.asyncChar && char !== this.syncTxChar) {
        this.onLog("rx", `[${this.logTag} EXTRA ${charUuid}] ${rawHex}`);
        return;
      }

      // Check ASCII "RideOn" prefix (0x52 0x69 0x64 0x65 0x4f 0x6e)
      if (bytes.length >= 6) {
        const prefix = new TextDecoder().decode(bytes.subarray(0, 6));
        if (prefix === "RideOn") {
          this.handshakeCompleted = true;
          this.onHandshake(true);
          this.onLog(
            "info",
            `[${this.logTag} RX] Handshake bestätigt ("RideOn") -> ${rawHex}`,
          );
          return;
        }
      }

      const opcode = bytes[0];

      if (opcode === 0x15) {
        this.idleCount += 1;
        this.onIdle(this.idleCount);
        if (this.verboseIdle) {
          this.onLog("rx", `[${this.logTag} Idle 0x15] ${rawHex}`);
        }
        return;
      }

      if (opcode === 0x19) {
        const pct = parseBatteryPacket(bytes.subarray(1));
        if (pct !== null) {
          this.onBattery(pct);
          if (pct !== this._lastBatteryPct || this.verboseIdle) {
            this.onLog("info", `[${this.logTag}] Akku (0x19): ${pct}%`);
          }
          this._lastBatteryPct = pct;
        } else {
          const idleChanged =
            this._lastIdleHex !== null && rawHex !== this._lastIdleHex;
          this._lastIdleHex = rawHex;
          if (idleChanged || this.verboseIdle) {
            this.onLog("rx", `[${this.logTag} Status 0x19] ${rawHex}`);
          }
        }
        return;
      }

      if (opcode === 0x23) {
        this._handleKeyPadPacket(bytes.subarray(1), rawHex);
        return;
      }

      const opcodeHex = `0x${opcode.toString(16).padStart(2, "0").toUpperCase()}`;
      this.onLog("rx", `[${this.logTag} RX ${opcodeHex}] ${rawHex}`);
    }

    _handleKeyPadPacket(payloadBytes, rawHex) {
      try {
        const { buttonMap, analogButtons, extraFields } =
          parseRideKeyPadStatus(payloadBytes);
        const changed = rawHex !== this._lastKeyPadHex;
        this._lastKeyPadHex = rawHex;

        const analogSuffix =
          analogButtons.length > 0
            ? ` | Analog=${analogButtons.map((a) => `Loc${a.location}:${a.analogValue}`).join(",")}`
            : "";
        const extraSuffix =
          extraFields.length > 0
            ? ` | ExtraFields=${extraFields.map((f) => `f${f.fieldNumber}(w${f.wireType}):${f.rawHex}`).join(",")}`
            : "";

        if (buttonMap === null) {
          this.onLog(
            "rx",
            `[${this.logTag} 0x23 RAW (ohne buttonMap)]${analogSuffix}${extraSuffix} ${rawHex}`,
          );
          if (analogButtons.length > 0) {
            this.onState({
              pressedIds: [],
              unknownBitsHex: null,
              buttonMapHex: "—",
              analogButtons,
              rawHex,
            });
          }
          return;
        }

        const pressedButtons = ZWIFT_RIDE_BUTTONS.filter(
          (btn) => (buttonMap & btn.mask) === 0,
        );
        const pressedIds = pressedButtons.map((btn) => btn.id);

        if (this.baselineMap === null) {
          if (pressedIds.length === 0) {
            this.baselineMap = buttonMap >>> 0;
          } else {
            this.baselineMap = 0xffffffff;
          }
        }

        const unknownBits =
          (this.baselineMap & ~buttonMap & ~ALL_KNOWN_MASK) >>> 0;
        const buttonMapHex = `0x${(buttonMap >>> 0).toString(16).padStart(8, "0").toUpperCase()}`;
        const unknownBitsHex =
          unknownBits !== 0
            ? `0x${unknownBits.toString(16).padStart(8, "0").toUpperCase()}`
            : null;

        if (pressedButtons.length > 0 || unknownBits !== 0) {
          const names = pressedButtons.map((b) => b.label);
          if (unknownBitsHex) names.push(`Unbekannt(${unknownBitsHex})`);
          this.onLog(
            "rx",
            `[${this.logTag} Tasten] ${names.join(" + ")} | Map=${buttonMapHex}${analogSuffix}${extraSuffix} | ${rawHex}`,
          );
        }

        for (const a of analogButtons) {
          if (a.location !== 0 && a.location !== 1) continue;
          const val = a.analogValue || 0;
          const dir = val >= 30 ? 1 : val <= -30 ? -1 : 0;
          if (dir !== this._lastAnalogDir[a.location]) {
            this._lastAnalogDir[a.location] = dir;
            const sideName = a.location === 0 ? "Links" : "Rechts";
            const valLabel = val > 0 ? `+${val}` : String(val);
            this.onLog("rx", `[${this.logTag} Hebel] ${sideName}: ${valLabel}`);
          }
        }

        if (extraFields.length > 0 && changed) {
          this.onLog(
            "rx",
            `[${this.logTag} 0x23 EXTRA] Map=${buttonMapHex}${analogSuffix}${extraSuffix} | ${rawHex}`,
          );
        }

        if (this.detectedRole === null && analogButtons.length > 0) {
          if (analogButtons.length >= 4) {
            this.detectedRole = "master";
            this.onLog(
              "info",
              `[${this.logTag}] Rolle erkannt: Links (Master, ${analogButtons.length} Analog-Kanäle)`,
            );
            this.onRole("master");
          } else if (analogButtons.length <= 2) {
            this.detectedRole = "slave";
            this.onLog(
              "info",
              `[${this.logTag}] Rolle erkannt: Rechts (Slave, ${analogButtons.length} Analog-Kanäle)`,
            );
            this.onRole("slave");
          }
        }

        this.onState({
          pressedIds,
          unknownBitsHex,
          buttonMapHex,
          analogButtons,
          role: this.detectedRole,
          rawHex,
        });
      } catch (err) {
        this.onLog(
          "warn",
          `[${this.logTag} 0x23] Decode-Fehler (${err.message}): ${rawHex}`,
        );
      }
    }

    _handleDisconnected() {
      this._cleanupListeners();
      this.handshakeCompleted = false;
      this.detectedRole = null;
      this.onHandshake(false);
      this._emitStatus("disconnected", "Verbindung getrennt");
      this.onLog(
        "warn",
        `[${this.logTag}] Verbindung zum Zwift Ride getrennt.`,
      );
    }

    _cleanupListeners() {
      for (const ch of this.subscribedChars) {
        ch.removeEventListener(
          "characteristicvaluechanged",
          this._onNotificationBound,
        );
      }
      this.subscribedChars = [];
      this.asyncChar = null;
      this.syncTxChar = null;
      this.syncRxChar = null;
      if (this.device) {
        this.device.removeEventListener(
          "gattserverdisconnected",
          this._onDisconnectedBound,
        );
      }
      this.service = null;
      this.server = null;
    }

    async disconnect() {
      const device = this.device;
      this._cleanupListeners();
      this.device = null;
      this.handshakeCompleted = false;
      this.detectedRole = null;
      this.onHandshake(false);
      if (device && device.gatt && device.gatt.connected) {
        device.gatt.disconnect();
      }
      this._emitStatus("disconnected", "Getrennt");
    }

    _emitStatus(state, message, deviceName = "") {
      this.onStatus({ state, message, deviceName });
    }
  }

  ZwiftRideClient.BUTTONS = ZWIFT_RIDE_BUTTONS;
  window.ZwiftRideClient = ZwiftRideClient;
})();
