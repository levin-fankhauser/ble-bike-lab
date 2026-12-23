const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("bleBridge", {
  onDeviceList: (callback) => {
    const listener = (_event, devices) => callback(devices);
    ipcRenderer.on("ble:device-list", listener);
    return () => {
      ipcRenderer.removeListener("ble:device-list", listener);
    };
  },
  selectDevice: (deviceId) => {
    ipcRenderer.send("ble:select-device", deviceId);
  },
  cancelSelection: () => {
    ipcRenderer.send("ble:cancel-selection");
  },
  resetTrafficLog: () => {
    ipcRenderer.send("ble:traffic-reset");
  },
  appendTrafficLog: (line) => {
    ipcRenderer.send("ble:traffic-append", line);
  },
});
