const fs = require("node:fs");
const path = require("node:path");
const { app, BrowserWindow, ipcMain } = require("electron/main");

const TRAFFIC_LOG_PATH = path.join(__dirname, "ble-traffic.log");

let pendingBluetoothCallback = null;

const resolvePendingBluetooth = (deviceId) => {
  if (!pendingBluetoothCallback) return;
  const cb = pendingBluetoothCallback;
  pendingBluetoothCallback = null;
  cb(deviceId || "");
};

ipcMain.on("ble:select-device", (_event, deviceId) => {
  resolvePendingBluetooth(deviceId);
});

ipcMain.on("ble:cancel-selection", () => {
  resolvePendingBluetooth("");
});

ipcMain.on("ble:traffic-reset", () => {
  try {
    fs.writeFileSync(TRAFFIC_LOG_PATH, "", "utf8");
  } catch (_err) {
    // Ignore write errors
  }
});

ipcMain.on("ble:traffic-append", (_event, line) => {
  fs.appendFile(TRAFFIC_LOG_PATH, `${line}\n`, "utf8", () => {});
});

const createWindow = () => {
  const win = new BrowserWindow({
    width: 1120,
    height: 820,
    backgroundColor: "#0f1115",
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  win.webContents.on("select-bluetooth-device", (event, deviceList, callback) => {
    event.preventDefault();
    pendingBluetoothCallback = callback;
    if (!win.isDestroyed()) {
      win.webContents.send("ble:device-list", deviceList);
    }
  });

  win.on("closed", () => {
    resolvePendingBluetooth("");
  });

  win.loadFile("index.html");
};

app.whenReady().then(() => {
  createWindow();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});
