(function () {
  "use strict";

  const PRIORITY_KEYWORDS = [
    "rivo",
    "elite",
    "kickr",
    "wahoo",
    "tacx",
    "neo",
    "flux",
    "jetblack",
    "saris",
    "zwift",
    "sf2",
    "click",
    "play",
  ];
  const MAX_LOG_LINES = 300;
  const STORAGE_TRAINER_ID = "bleBikeLab.trainer.deviceId";
  const STORAGE_TRAINER_NAME = "bleBikeLab.trainer.deviceName";

  function loadSavedTrainer() {
    try {
      return {
        id: window.localStorage.getItem(STORAGE_TRAINER_ID) || null,
        name: window.localStorage.getItem(STORAGE_TRAINER_NAME) || null,
      };
    } catch (_err) {
      return { id: null, name: null };
    }
  }

  function saveTrainer(id, name) {
    try {
      if (id) {
        window.localStorage.setItem(STORAGE_TRAINER_ID, id);
      }
      if (name) {
        window.localStorage.setItem(STORAGE_TRAINER_NAME, name);
      }
    } catch (_err) {
      // Ignore storage errors
    }
  }

  function clearSavedTrainer() {
    try {
      window.localStorage.removeItem(STORAGE_TRAINER_ID);
      window.localStorage.removeItem(STORAGE_TRAINER_NAME);
    } catch (_err) {
      // Ignore storage errors
    }
  }

  // DOM references
  const logOutputEl = document.getElementById("ble-log");
  const btnSnifferToggle = document.getElementById("btn-sniffer-toggle");
  const btnSnifferMarker = document.getElementById("btn-sniffer-marker");
  const chkVerboseIdle = document.getElementById("chk-verbose-idle");
  const btnClearLog = document.getElementById("btn-clear-log");

  // Trainer DOM
  const btnTrainerConnect = document.getElementById("btn-trainer-connect");
  const btnTrainerForget = document.getElementById("btn-trainer-forget");
  const trainerStatusBadge = document.getElementById("trainer-status-badge");
  const trainerDeviceName = document.getElementById("trainer-device-name");
  const trainerCapabilitiesEl = document.getElementById("trainer-capabilities");
  const metricPowerEl = document.getElementById("metric-power");
  const metricCadenceEl = document.getElementById("metric-cadence");
  const metricTorqueEl = document.getElementById("metric-torque");
  const metricSpeedEl = document.getElementById("metric-speed");

  function updateTrainerForgetButtonVisibility() {
    const saved = loadSavedTrainer();
    btnTrainerForget.classList.toggle("hidden", !saved.id);
  }

  function updateDisconnectedTrainerSubtitle() {
    const saved = loadSavedTrainer();
    if (saved.id) {
      const label = saved.name ? `${saved.name} (${saved.id})` : saved.id;
      trainerDeviceName.textContent = `Gespeicherter Trainer: ${label}`;
    } else {
      trainerDeviceName.textContent = "Kein Trainer verbunden";
    }
  }

  const ergWattsInput = document.getElementById("erg-watts-input");
  const btnSetErg = document.getElementById("btn-set-erg");
  const ergPresetBtns = Array.from(document.querySelectorAll(".erg-preset"));

  const slopeSlider = document.getElementById("slope-slider");
  const slopeValueLabel = document.getElementById("slope-value-label");
  const btnSetSlope = document.getElementById("btn-set-slope");
  const slopePresetBtns = Array.from(document.querySelectorAll(".slope-preset"));

  const resistanceSlider = document.getElementById("resistance-slider");
  const resistanceValueLabel = document.getElementById("resistance-value-label");
  const btnSetResistance = document.getElementById("btn-set-resistance");

  const STORAGE_MASTER_ID = "bleBikeLab.zwiftRide.masterId";
  const STORAGE_SLAVE_ID = "bleBikeLab.zwiftRide.slaveId";

  function loadSavedRideIds() {
    try {
      return {
        masterId: window.localStorage.getItem(STORAGE_MASTER_ID) || null,
        slaveId: window.localStorage.getItem(STORAGE_SLAVE_ID) || null,
      };
    } catch (_err) {
      return { masterId: null, slaveId: null };
    }
  }

  function saveMasterId(id) {
    try {
      if (id) {
        window.localStorage.setItem(STORAGE_MASTER_ID, id);
      } else {
        window.localStorage.removeItem(STORAGE_MASTER_ID);
      }
      if (window.localStorage.getItem(STORAGE_SLAVE_ID) === id) {
        window.localStorage.removeItem(STORAGE_SLAVE_ID);
      }
    } catch (_err) {
      // Ignore storage errors
    }
  }

  function saveSlaveId(id) {
    try {
      if (id) {
        window.localStorage.setItem(STORAGE_SLAVE_ID, id);
      } else {
        window.localStorage.removeItem(STORAGE_SLAVE_ID);
      }
      if (window.localStorage.getItem(STORAGE_MASTER_ID) === id) {
        window.localStorage.removeItem(STORAGE_MASTER_ID);
      }
    } catch (_err) {
      // Ignore storage errors
    }
  }

  function clearSavedRideIds() {
    try {
      window.localStorage.removeItem(STORAGE_MASTER_ID);
      window.localStorage.removeItem(STORAGE_SLAVE_ID);
    } catch (_err) {
      // Ignore storage errors
    }
  }

  // Zwift Ride DOM
  const btnRideConnect = document.getElementById("btn-ride-connect");
  const btnRideForget = document.getElementById("btn-ride-forget");
  const rideStatusBadge = document.getElementById("ride-status-badge");
  const rideDeviceName = document.getElementById("ride-device-name");
  const rideRolePill = document.getElementById("ride-role-pill");
  const rideHandshakePill = document.getElementById("ride-handshake-pill");
  const rideBatteryPill = document.getElementById("ride-battery-pill");
  const rideIdlePill = document.getElementById("ride-idle-pill");
  const rideRoleBanner = document.getElementById("ride-role-banner");
  const rideRoleBannerText = document.getElementById("ride-role-banner-text");
  const btnRideSwitchMaster = document.getElementById("btn-ride-switch-master");

  const rideButtonsLeft = document.getElementById("ride-buttons-left");
  const rideButtonsRight = document.getElementById("ride-buttons-right");
  const ridePressedSummary = document.getElementById("ride-pressed-summary");
  const rideButtonMapHex = document.getElementById("ride-buttonmap-hex");
  const rideUnknownLabel = document.getElementById("ride-unknown-label");
  const rideAnalogSummary = document.getElementById("ride-analog-summary");

  const leverDom = {
    0: {
      val: document.getElementById("lever-left-val"),
      slider: document.getElementById("lever-left-slider"),
      neg: document.getElementById("lever-left-neg"),
      pos: document.getElementById("lever-left-pos"),
    },
    1: {
      val: document.getElementById("lever-right-val"),
      slider: document.getElementById("lever-right-slider"),
      neg: document.getElementById("lever-right-neg"),
      pos: document.getElementById("lever-right-pos"),
    },
  };

  // Modal DOM
  const pickerModal = document.getElementById("picker-modal");
  const pickerTitle = document.getElementById("picker-title");
  const pickerHint = document.getElementById("picker-hint");
  const pickerDeviceList = document.getElementById("picker-device-list");
  const btnPickerCancel = document.getElementById("btn-picker-cancel");

  let pickerActiveTarget = null;
  let pickerSlotKey = null;
  let pendingAutoSelectId = null;
  let autoSelectTimeout = null;
  let lastScannedZwiftIds = [];
  let currentRideDeviceId = null;
  let switchCandidateMasterId = null;
  const selectedDeviceIds = {
    trainer: null,
  };
  const rideButtonTiles = new Map();

  function updateForgetButtonVisibility() {
    const saved = loadSavedRideIds();
    const hasSaved = Boolean(saved.masterId || saved.slaveId);
    btnRideForget.classList.toggle("hidden", !hasSaved);
  }

  function updateDisconnectedRideSubtitle() {
    const saved = loadSavedRideIds();
    if (saved.masterId) {
      rideDeviceName.textContent = `Gespeicherter Master: ${saved.masterId}`;
    } else {
      rideDeviceName.textContent = "Kein Controller verbunden";
    }
  }

  let snifferActive = false;
  let snifferPacketCount = 0;

  function formatNowTs() {
    return new Date().toTimeString().slice(0, 8);
  }

  function writeTrafficLine(text) {
    if (window.bleBridge && typeof window.bleBridge.appendTrafficLog === "function") {
      window.bleBridge.appendTrafficLog(text);
    }
  }

  function appendLog(level, message) {
    const ts = formatNowTs();
    const formatted = `[${ts}] ${message}`;
    const line = document.createElement("div");
    line.className = `log-line log-${level}`;
    line.textContent = formatted;
    logOutputEl.appendChild(line);

    while (logOutputEl.childElementCount > MAX_LOG_LINES) {
      logOutputEl.removeChild(logOutputEl.firstElementChild);
    }
    logOutputEl.scrollTop = logOutputEl.scrollHeight;

    writeTrafficLine(formatted);
  }

  function setBadgeState(badgeEl, state, text) {
    badgeEl.className = "badge";
    if (state === "connected") {
      badgeEl.classList.add("badge-connected");
    } else if (state === "scanning" || state === "connecting") {
      badgeEl.classList.add("badge-connecting");
    } else if (state === "error") {
      badgeEl.classList.add("badge-error");
    } else {
      badgeEl.classList.add("badge-idle");
    }
    badgeEl.textContent = text;
  }

  function setTrainerControlsEnabled(enabled) {
    const controls = [
      ergWattsInput,
      btnSetErg,
      slopeSlider,
      btnSetSlope,
      resistanceSlider,
      btnSetResistance,
      ...ergPresetBtns,
      ...slopePresetBtns,
    ];
    controls.forEach((el) => {
      el.disabled = !enabled;
    });
  }

  function resetTrainerMetrics() {
    metricPowerEl.textContent = "—";
    metricCadenceEl.textContent = "—";
    metricTorqueEl.textContent = "—";
    metricSpeedEl.textContent = "—";
  }

  // Build Zwift Ride button tiles
  function initZwiftRideGrid() {
    window.ZwiftRideClient.BUTTONS.forEach((btn) => {
      const tile = document.createElement("div");
      tile.className = "ride-btn-tile";
      tile.dataset.buttonId = btn.id;
      tile.textContent = btn.label;
      if (btn.group === "left") {
        rideButtonsLeft.appendChild(tile);
      } else {
        rideButtonsRight.appendChild(tile);
      }
      rideButtonTiles.set(btn.id, tile);
    });
  }

  function hideRoleBanner() {
    rideRoleBanner.classList.add("hidden");
    rideRoleBannerText.textContent = "";
    btnRideSwitchMaster.classList.add("hidden");
    switchCandidateMasterId = null;
  }

  function resetRideUI() {
    rideButtonTiles.forEach((tile) => tile.classList.remove("active"));
    rideRolePill.textContent = "Rolle: —";
    rideRolePill.classList.remove("ok", "warn");
    rideHandshakePill.textContent = "Handshake: —";
    rideHandshakePill.classList.remove("ok");
    rideBatteryPill.textContent = "Akku: —";
    rideIdlePill.textContent = "Idle: 0";
    ridePressedSummary.textContent = "Keine Taste gedrückt";
    rideButtonMapHex.textContent = "—";
    rideUnknownLabel.textContent = "";
    rideAnalogSummary.textContent = "—";
    [0, 1].forEach((loc) => {
      const ui = leverDom[loc];
      ui.val.textContent = "0";
      ui.slider.value = "0";
      ui.neg.classList.remove("active");
      ui.pos.classList.remove("active");
    });
    hideRoleBanner();
  }

  function renderRideState({ pressedIds, unknownBitsHex, buttonMapHex, analogButtons }) {
    const pressedSet = new Set(pressedIds || []);

    rideButtonTiles.forEach((tile, id) => {
      tile.classList.toggle("active", pressedSet.has(id));
    });

    const activeLabels = window.ZwiftRideClient.BUTTONS.filter((b) => pressedSet.has(b.id)).map(
      (b) => b.label
    );
    if (unknownBitsHex) {
      activeLabels.push(`Unbekannt (${unknownBitsHex})`);
      rideUnknownLabel.textContent = `Unbekannte Bits: ${unknownBitsHex}`;
    } else {
      rideUnknownLabel.textContent = "";
    }

    ridePressedSummary.textContent =
      activeLabels.length > 0 ? activeLabels.join(" + ") : "Keine Taste gedrückt";
    rideButtonMapHex.textContent = buttonMapHex || "—";

    const analogMap = new Map();
    (analogButtons || []).forEach((a) => {
      if (a.location === null || a.location === undefined) return;
      analogMap.set(a.location, a.analogValue || 0);
    });

    const formatSigned = (v) => (v > 0 ? `+${v}` : String(v));
    [0, 1].forEach((loc) => {
      const ui = leverDom[loc];
      const val = analogMap.has(loc) ? analogMap.get(loc) : 0;
      ui.val.textContent = formatSigned(val);
      ui.slider.value = String(val);
      ui.neg.classList.toggle("active", val <= -30);
      ui.pos.classList.toggle("active", val >= 30);
    });

    const leftVal = analogMap.has(0) ? analogMap.get(0) : 0;
    const rightVal = analogMap.has(1) ? analogMap.get(1) : 0;
    rideAnalogSummary.textContent = `Links (Loc 0): ${formatSigned(leftVal)} | Rechts (Loc 1): ${formatSigned(rightVal)}`;
  }

  function clearAutoSelectTimer() {
    if (autoSelectTimeout !== null) {
      clearTimeout(autoSelectTimeout);
      autoSelectTimeout = null;
    }
  }

  // BLE Picker Modal helpers
  function openPicker(targetLabel, slotKey, customHint = null) {
    pickerActiveTarget = targetLabel;
    pickerSlotKey = slotKey;
    pickerTitle.textContent = `${targetLabel} auswählen`;
    pickerHint.textContent =
      customHint ||
      "Wähle das passende Gerät aus der Live-Liste. Unbekannte Geräte füllen sich oft nach 1–2 Sekunden.";
    pickerDeviceList.innerHTML =
      '<li class="device-empty">Suche nach Bluetooth-LE-Geräten in der Nähe…</li>';
    pickerModal.classList.remove("hidden");
  }

  function closePicker() {
    clearAutoSelectTimer();
    pickerActiveTarget = null;
    pickerSlotKey = null;
    pendingAutoSelectId = null;
    pickerModal.classList.add("hidden");
    pickerDeviceList.innerHTML = "";
  }

  function scoreDevice(device) {
    const rawName = (device.deviceName || "").trim();
    const lower = rawName.toLowerCase();
    if (!rawName) return 2;
    if (PRIORITY_KEYWORDS.some((kw) => lower.includes(kw))) return 0;
    return 1;
  }

  function renderDeviceList(devices) {
    if (!pickerActiveTarget) return;
    if (!devices || devices.length === 0) {
      pickerDeviceList.innerHTML =
        '<li class="device-empty">Noch keine Geräte gefunden – ist Bluetooth aktiv?</li>';
      return;
    }

    if (pickerSlotKey === "trainer" && pendingAutoSelectId) {
      const match = devices.find((d) => d.deviceId === pendingAutoSelectId);
      if (match) {
        const targetId = pendingAutoSelectId;
        clearAutoSelectTimer();
        pendingAutoSelectId = null;
        selectedDeviceIds.trainer = targetId;
        appendLog(
          "info",
          `[FTMS] Auto-Connect auf ${match.deviceName || "FTMS-Trainer"} (${targetId})`
        );
        window.bleBridge.selectDevice(targetId);
        closePicker();
        return;
      }
    }

    if (pickerSlotKey === "ride") {
      lastScannedZwiftIds = devices
        .filter((d) => /zwift|sf2/i.test(d.deviceName || ""))
        .map((d) => d.deviceId);

      if (pendingAutoSelectId) {
        const match = devices.find((d) => d.deviceId === pendingAutoSelectId);
        if (match) {
          const targetId = pendingAutoSelectId;
          clearAutoSelectTimer();
          pendingAutoSelectId = null;
          currentRideDeviceId = targetId;
          appendLog("info", `[Ride] Auto-Connect auf ${match.deviceName || "Zwift Ride"} (${targetId})`);
          window.bleBridge.selectDevice(targetId);
          closePicker();
          return;
        }
      }
    }

    const saved = loadSavedRideIds();
    const savedTrainer = loadSavedTrainer();
    const sorted = [...devices].sort((a, b) => {
      const diff = scoreDevice(a) - scoreDevice(b);
      if (diff !== 0) return diff;
      return (a.deviceName || "").localeCompare(b.deviceName || "");
    });

    pickerDeviceList.innerHTML = "";
    sorted.forEach((dev) => {
      const li = document.createElement("li");
      const btn = document.createElement("button");
      btn.type = "button";
      const isMatch = scoreDevice(dev) === 0;
      btn.className = isMatch ? "device-item device-item-match" : "device-item";

      const nameSpan = document.createElement("span");
      nameSpan.className = "device-item-name";
      nameSpan.textContent = dev.deviceName ? dev.deviceName : "Unbekanntes Gerät";

      const metaSpan = document.createElement("span");
      metaSpan.className = "device-item-meta";

      if (dev.deviceId === saved.masterId) {
        const tagSpan = document.createElement("span");
        tagSpan.className = "device-item-tag device-item-tag-master";
        tagSpan.textContent = "Links (Master)";
        metaSpan.appendChild(tagSpan);
      } else if (dev.deviceId === saved.slaveId) {
        const tagSpan = document.createElement("span");
        tagSpan.className = "device-item-tag device-item-tag-slave";
        tagSpan.textContent = "Rechts (Slave)";
        metaSpan.appendChild(tagSpan);
      } else if (dev.deviceId === selectedDeviceIds.trainer) {
        const tagSpan = document.createElement("span");
        tagSpan.className = "device-item-tag";
        tagSpan.textContent = "Verbunden";
        metaSpan.appendChild(tagSpan);
      } else if (dev.deviceId === savedTrainer.id) {
        const tagSpan = document.createElement("span");
        tagSpan.className = "device-item-tag device-item-tag-master";
        tagSpan.textContent = "Gespeichert";
        metaSpan.appendChild(tagSpan);
      }

      const idSpan = document.createElement("span");
      idSpan.className = "device-item-id";
      idSpan.textContent = dev.deviceId;
      metaSpan.appendChild(idSpan);

      btn.appendChild(nameSpan);
      btn.appendChild(metaSpan);
      btn.addEventListener("click", () => {
        if (pickerSlotKey === "trainer") {
          selectedDeviceIds.trainer = dev.deviceId;
        } else if (pickerSlotKey === "ride") {
          currentRideDeviceId = dev.deviceId;
        }
        window.bleBridge.selectDevice(dev.deviceId);
        closePicker();
      });

      li.appendChild(btn);
      pickerDeviceList.appendChild(li);
    });
  }

  function cancelPicker() {
    if (!pickerActiveTarget) return;
    window.bleBridge.cancelSelection();
    closePicker();
  }

  if (window.bleBridge) {
    window.bleBridge.onDeviceList((devices) => {
      renderDeviceList(devices);
    });
  } else {
    appendLog("error", "bleBridge nicht verfügbar – preload.js prüfen.");
  }

  btnPickerCancel.addEventListener("click", cancelPicker);
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && pickerActiveTarget) {
      cancelPicker();
    }
  });

  // Clients
  const ftmsClient = new window.FTMSClient({
    onLog: appendLog,
    onStatus: ({ state, message, deviceName }) => {
      if (state === "connected") {
        setBadgeState(trainerStatusBadge, "connected", "Verbunden");
        if (selectedDeviceIds.trainer) {
          saveTrainer(selectedDeviceIds.trainer, deviceName || "FTMS-Trainer");
          updateTrainerForgetButtonVisibility();
        }
        const idSuffix = selectedDeviceIds.trainer ? ` (${selectedDeviceIds.trainer})` : "";
        trainerDeviceName.textContent = `${deviceName || "FTMS-Trainer"}${idSuffix}`;
        btnTrainerConnect.textContent = "Trennen";
        btnTrainerConnect.className = "btn btn-danger";
        btnTrainerConnect.disabled = false;
        setTrainerControlsEnabled(true);
      } else if (state === "scanning" || state === "connecting") {
        setBadgeState(
          trainerStatusBadge,
          state,
          state === "scanning" ? "Scannt..." : "Verbindet..."
        );
        if (deviceName) trainerDeviceName.textContent = deviceName;
        btnTrainerConnect.disabled = true;
        setTrainerControlsEnabled(false);
      } else {
        selectedDeviceIds.trainer = null;
        setBadgeState(trainerStatusBadge, "idle", "Getrennt");
        if (message && message !== "Getrennt" && message !== "Verbindung getrennt") {
          trainerDeviceName.textContent = message;
        } else {
          updateDisconnectedTrainerSubtitle();
        }
        btnTrainerConnect.textContent = "Trainer verbinden";
        btnTrainerConnect.className = "btn btn-primary";
        btnTrainerConnect.disabled = false;
        setTrainerControlsEnabled(false);
        resetTrainerMetrics();
      }
    },
    onCapabilities: ({ resistanceRange, powerRange }) => {
      const parts = [];
      if (powerRange) {
        parts.push(`Leistung: ${powerRange.min}–${powerRange.max} W`);
      }
      if (resistanceRange) {
        parts.push(
          `Widerstand (0x2AD6): ${resistanceRange.min.toFixed(1)}–${resistanceRange.max.toFixed(1)}`
        );
        const minSlider = Math.max(0, Math.min(25, resistanceRange.min));
        const maxSlider = Math.max(minSlider + 1, Math.min(25, resistanceRange.max));
        resistanceSlider.min = String(minSlider);
        resistanceSlider.max = String(maxSlider);
        if (resistanceRange.increment > 0 && resistanceRange.increment <= 5) {
          resistanceSlider.step = String(resistanceRange.increment);
        }
        const current = Math.min(maxSlider, Math.max(minSlider, Number(resistanceSlider.value)));
        resistanceSlider.value = String(current);
        resistanceValueLabel.textContent = current.toFixed(1);
      }
      trainerCapabilitiesEl.textContent =
        parts.length > 0 ? parts.join(" · ") : "Keine Bereichs-Metadaten (Standardwerte aktiv).";
    },
    onMetrics: ({ powerWatts, cadenceRpm, torqueNm, speedKmh }) => {
      metricPowerEl.textContent = powerWatts !== null ? String(powerWatts) : "—";
      metricCadenceEl.textContent = cadenceRpm !== null ? cadenceRpm.toFixed(0) : "—";
      metricTorqueEl.textContent =
        powerWatts !== null && cadenceRpm !== null ? torqueNm.toFixed(1) : "—";
      metricSpeedEl.textContent = speedKmh !== null ? speedKmh.toFixed(1) : "—";
    },
  });

  const rideClient = new window.ZwiftRideClient({
    label: "Ride",
    onLog: appendLog,
    onStatus: ({ state, message, deviceName }) => {
      if (state === "connected") {
        setBadgeState(rideStatusBadge, "connected", "Verbunden");
        const idSuffix = currentRideDeviceId ? ` (${currentRideDeviceId})` : "";
        rideDeviceName.textContent = `${deviceName || "Zwift Ride"}${idSuffix}`;
        btnRideConnect.textContent = "Trennen";
        btnRideConnect.className = "btn btn-danger";
        btnRideConnect.disabled = false;

        const saved = loadSavedRideIds();
        if (currentRideDeviceId && currentRideDeviceId === saved.masterId) {
          rideRolePill.textContent = "Links (Master) — beide Seiten";
          rideRolePill.classList.add("ok");
          rideRolePill.classList.remove("warn");
        } else {
          rideRolePill.textContent = "Rolle: Taste drücken…";
          rideRolePill.classList.remove("ok", "warn");
        }
      } else if (state === "scanning" || state === "connecting") {
        setBadgeState(
          rideStatusBadge,
          state,
          state === "scanning" ? "Scannt..." : "Verbindet..."
        );
        if (deviceName) rideDeviceName.textContent = deviceName;
        btnRideConnect.disabled = true;
      } else {
        currentRideDeviceId = null;
        setBadgeState(rideStatusBadge, "idle", "Getrennt");
        if (message && message !== "Getrennt" && message !== "Verbindung getrennt") {
          rideDeviceName.textContent = message;
        } else {
          updateDisconnectedRideSubtitle();
        }
        btnRideConnect.textContent = "Zwift Ride verbinden";
        btnRideConnect.className = "btn btn-primary";
        btnRideConnect.disabled = false;
        resetRideUI();
      }
    },
    onRole: (role) => {
      if (role === "master") {
        if (currentRideDeviceId) {
          saveMasterId(currentRideDeviceId);
        }
        rideRolePill.textContent = "Links (Master) — beide Seiten";
        rideRolePill.classList.add("ok");
        rideRolePill.classList.remove("warn");
        hideRoleBanner();
        updateForgetButtonVisibility();
      } else if (role === "slave") {
        if (currentRideDeviceId) {
          saveSlaveId(currentRideDeviceId);
        }
        rideRolePill.textContent = "Rechts (Slave)";
        rideRolePill.classList.add("warn");
        rideRolePill.classList.remove("ok");
        updateForgetButtonVisibility();

        const saved = loadSavedRideIds();
        const candidateFromSaved =
          saved.masterId && saved.masterId !== currentRideDeviceId ? saved.masterId : null;
        const candidateFromScan =
          lastScannedZwiftIds.find((id) => id !== currentRideDeviceId) || null;
        const candidateId = candidateFromSaved || candidateFromScan;

        rideRoleBanner.classList.remove("hidden");
        if (candidateId) {
          switchCandidateMasterId = candidateId;
          rideRoleBannerText.textContent =
            "Rechter Controller (Slave) erkannt — der linke Master ist ebenfalls aktiv.";
          btnRideSwitchMaster.classList.remove("hidden");
        } else {
          switchCandidateMasterId = null;
          rideRoleBannerText.textContent =
            "Nur rechter Controller aktiv (Fallback-Modus, linke Seite ist aus).";
          btnRideSwitchMaster.classList.add("hidden");
        }
      }
    },
    onHandshake: (ok) => {
      if (ok) {
        rideHandshakePill.textContent = "Handshake: OK";
        rideHandshakePill.classList.add("ok");
      } else {
        rideHandshakePill.textContent = "Handshake: —";
        rideHandshakePill.classList.remove("ok");
      }
    },
    onBattery: (pct) => {
      rideBatteryPill.textContent = `Akku: ${pct}%`;
    },
    onIdle: (count) => {
      rideIdlePill.textContent = `Idle: ${count}`;
    },
    onTraffic: ({ tag, charUuid, rawHex }) => {
      if (!snifferActive) return;
      snifferPacketCount += 1;
      const ts = formatNowTs();
      writeTrafficLine(`[${ts}] [TRAFFIC ${tag} ${charUuid}] ${rawHex}`);
      btnSnifferToggle.textContent = `Sniffer stoppen (${snifferPacketCount} Pakete)`;
    },
    onState: (state) => {
      renderRideState(state);
    },
  });

  async function startRideConnect(autoSelectId = null, customHint = null) {
    lastScannedZwiftIds = [];
    pendingAutoSelectId = autoSelectId;
    openPicker("Zwift Ride", "ride", customHint);

    if (autoSelectId) {
      autoSelectTimeout = setTimeout(() => {
        autoSelectTimeout = null;
        if (pendingAutoSelectId && pickerSlotKey === "ride") {
          pendingAutoSelectId = null;
          pickerHint.textContent =
            "Gespeicherter linker Controller nicht gefunden – du kannst unten auch den rechten als Fallback wählen.";
          appendLog(
            "warn",
            `[Ride] Gespeicherter Master (${autoSelectId}) nicht in 3 s gefunden – manuelle Auswahl offen.`
          );
        }
      }, 3000);
    }

    try {
      await rideClient.connect();
    } catch (err) {
      closePicker();
      currentRideDeviceId = null;
      if (err && err.name === "NotFoundError") {
        appendLog("info", "[Ride] Geräteauswahl abgebrochen.");
        setBadgeState(rideStatusBadge, "idle", "Getrennt");
        updateDisconnectedRideSubtitle();
        btnRideConnect.disabled = false;
      } else {
        appendLog("error", `[Ride Fehler] ${err.message || err}`);
        setBadgeState(rideStatusBadge, "error", "Fehler");
        btnRideConnect.disabled = false;
      }
    }
  }

  // Connect / Disconnect handlers
  btnTrainerConnect.addEventListener("click", async () => {
    if (ftmsClient.isConnected) {
      await ftmsClient.disconnect();
      return;
    }

    const saved = loadSavedTrainer();
    pendingAutoSelectId = saved.id || null;
    const customHint = saved.id
      ? `Suche gespeicherten Trainer (${saved.name || saved.id})…`
      : null;
    openPicker("Smart-Trainer (FTMS)", "trainer", customHint);

    if (saved.id) {
      autoSelectTimeout = setTimeout(() => {
        autoSelectTimeout = null;
        if (pendingAutoSelectId && pickerSlotKey === "trainer") {
          pendingAutoSelectId = null;
          pickerHint.textContent =
            "Gespeicherter Trainer nicht gefunden – du kannst unten manuell ein Gerät wählen.";
          appendLog(
            "warn",
            `[FTMS] Gespeicherter Trainer (${saved.name || saved.id}) nicht in 3 s gefunden – manuelle Auswahl offen.`
          );
        }
      }, 3000);
    }

    try {
      await ftmsClient.connect();
    } catch (err) {
      closePicker();
      selectedDeviceIds.trainer = null;
      if (err && err.name === "NotFoundError") {
        appendLog("info", "[FTMS] Geräteauswahl abgebrochen.");
        setBadgeState(trainerStatusBadge, "idle", "Getrennt");
        updateDisconnectedTrainerSubtitle();
        btnTrainerConnect.disabled = false;
      } else {
        appendLog("error", `[FTMS Fehler] ${err.message || err}`);
        setBadgeState(trainerStatusBadge, "error", "Fehler");
        btnTrainerConnect.disabled = false;
      }
    }
  });

  btnTrainerForget.addEventListener("click", () => {
    clearSavedTrainer();
    updateTrainerForgetButtonVisibility();
    if (!ftmsClient.isConnected) {
      updateDisconnectedTrainerSubtitle();
    }
    appendLog("info", "[FTMS] Gespeicherter Trainer zurückgesetzt.");
  });

  btnRideConnect.addEventListener("click", async () => {
    if (rideClient.isConnected) {
      await rideClient.disconnect();
      return;
    }

    const saved = loadSavedRideIds();
    if (saved.masterId) {
      await startRideConnect(
        saved.masterId,
        "Suche gespeicherten Zwift Ride (Links/Master)…"
      );
    } else {
      await startRideConnect(null, null);
    }
  });

  btnRideSwitchMaster.addEventListener("click", async () => {
    const targetId = switchCandidateMasterId;
    if (!targetId) return;
    hideRoleBanner();
    await rideClient.disconnect();
    await startRideConnect(targetId, "Wechsle auf linken Controller (Master)…");
  });

  btnRideForget.addEventListener("click", () => {
    clearSavedRideIds();
    updateForgetButtonVisibility();
    if (!rideClient.isConnected) {
      updateDisconnectedRideSubtitle();
    }
    appendLog("info", "[Ride] Gespeicherte Master-/Slave-IDs zurückgesetzt.");
  });

  // Trainer controls
  async function applyErg(watts) {
    try {
      await ftmsClient.setTargetPower(watts);
    } catch (err) {
      appendLog("error", `[FTMS ERG Fehler] ${err.message || err}`);
    }
  }

  btnSetErg.addEventListener("click", () => applyErg(Number(ergWattsInput.value)));
  ergPresetBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const watts = Number(btn.dataset.watts);
      ergWattsInput.value = String(watts);
      applyErg(watts);
    });
  });

  async function applySlope(grade) {
    try {
      await ftmsClient.setSimulationGrade(grade);
    } catch (err) {
      appendLog("error", `[FTMS Slope Fehler] ${err.message || err}`);
    }
  }

  slopeSlider.addEventListener("input", () => {
    slopeValueLabel.textContent = `${Number(slopeSlider.value).toFixed(1)} %`;
  });
  btnSetSlope.addEventListener("click", () => applySlope(Number(slopeSlider.value)));
  slopePresetBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const grade = Number(btn.dataset.grade);
      slopeSlider.value = String(grade);
      slopeValueLabel.textContent = `${grade.toFixed(1)} %`;
      applySlope(grade);
    });
  });

  resistanceSlider.addEventListener("input", () => {
    resistanceValueLabel.textContent = Number(resistanceSlider.value).toFixed(1);
  });
  btnSetResistance.addEventListener("click", async () => {
    try {
      await ftmsClient.setResistanceLevel(Number(resistanceSlider.value));
    } catch (err) {
      appendLog("error", `[FTMS Resistance Fehler] ${err.message || err}`);
    }
  });

  // Log & sniffer controls
  btnSnifferToggle.addEventListener("click", () => {
    if (!snifferActive) {
      snifferActive = true;
      snifferPacketCount = 0;
      if (window.bleBridge && typeof window.bleBridge.resetTrafficLog === "function") {
        window.bleBridge.resetTrafficLog();
      }
      rideClient.setSniffAll(true);
      btnSnifferToggle.textContent = "Sniffer stoppen (0 Pakete)";
      btnSnifferToggle.classList.add("btn-recording");
      btnSnifferMarker.disabled = false;
      appendLog(
        "info",
        `=== SNIFFER START === Ride=${rideClient.isConnected ? "verbunden" : "getrennt"}`
      );
    } else {
      snifferActive = false;
      rideClient.setSniffAll(false);
      btnSnifferToggle.textContent = "Traffic-Sniffer starten";
      btnSnifferToggle.classList.remove("btn-recording");
      btnSnifferMarker.disabled = true;
      appendLog(
        "info",
        `=== SNIFFER STOP (${snifferPacketCount} Pakete in ble-traffic.log) ===`
      );
    }
  });
  btnSnifferMarker.addEventListener("click", () => {
    appendLog("warn", "--- MARKER ---");
  });
  chkVerboseIdle.addEventListener("change", () => {
    rideClient.setVerboseIdle(chkVerboseIdle.checked);
  });
  btnClearLog.addEventListener("click", () => {
    logOutputEl.innerHTML = "";
  });

  // Initialize UI
  if (window.bleBridge && typeof window.bleBridge.resetTrafficLog === "function") {
    window.bleBridge.resetTrafficLog();
  }
  initZwiftRideGrid();
  updateTrainerForgetButtonVisibility();
  updateDisconnectedTrainerSubtitle();
  updateForgetButtonVisibility();
  updateDisconnectedRideSubtitle();
  appendLog("info", "ble-bike-lab bereit. Bitte FTMS-Trainer und/oder Zwift Ride verbinden.");
})();
