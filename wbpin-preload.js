const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('wbPinApi', {
  onData: function (callback) {
    ipcRenderer.on('wbpin:data', function (_event, data) { callback(data); });
  },
  onPinState: function (callback) {
    ipcRenderer.on('wbpin:pin-state', function (_event, data) { callback(data); });
  },
  togglePin: function (id) {
    ipcRenderer.send('wbpin:toggle-pin', id);
  },
  close: function (id) {
    ipcRenderer.send('wbpin:close', id);
  },
  copyText: function (text) {
    ipcRenderer.send('wbpin:copy', text);
  }
});
