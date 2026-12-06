const { contextBridge, ipcRenderer, webUtils } = require('electron');

contextBridge.exposeInMainWorld('noteApi', {
  getPathForFile: function (file) {
    if (webUtils && typeof webUtils.getPathForFile === 'function') {
      return webUtils.getPathForFile(file);
    }
    return file && file.path ? file.path : '';
  },
  onData: function (callback) {
    ipcRenderer.on('note:data', function (_event, data) { callback(data); });
  },
  onPinState: function (callback) {
    ipcRenderer.on('note:pin-state', function (_event, data) { callback(data); });
  },
  onBounds: function (callback) {
    ipcRenderer.on('note:bounds', function (_event, data) { callback(data); });
  },
  update: function (payload) {
    ipcRenderer.send('note:update', payload);
  },
  openPath: function (target) {
    return ipcRenderer.invoke('shell:openPath', target);
  },
  togglePin: function (id) {
    ipcRenderer.send('note:toggle-pin', id);
  },
  close: function (id) {
    ipcRenderer.send('note:close', id);
  },
  resize: function (id, dx, dy) {
    ipcRenderer.send('note:resize', id, dx, dy);
  }
});
