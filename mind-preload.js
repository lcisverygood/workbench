const { contextBridge, ipcRenderer, webUtils } = require('electron');

contextBridge.exposeInMainWorld('mindApi', {
  getPathForFile: function (file) {
    if (webUtils && typeof webUtils.getPathForFile === 'function') {
      return webUtils.getPathForFile(file);
    }
    return file && file.path ? file.path : '';
  },
  onData: function (callback) {
    ipcRenderer.on('mind:data', function (_event, data) { callback(data); });
  },
  update: function (payload) {
    ipcRenderer.send('note:update', payload);
  },
  close: function (id) {
    ipcRenderer.send('note:close', id);
  },
  openPath: function (target) {
    return ipcRenderer.invoke('shell:openPath', target);
  }
});
