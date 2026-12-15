const { contextBridge, ipcRenderer, webUtils } = require('electron');

contextBridge.exposeInMainWorld('workbench', {
  getPathForFile: (file) => {
    if (webUtils && typeof webUtils.getPathForFile === 'function') {
      return webUtils.getPathForFile(file);
    }
    return file && file.path ? file.path : '';
  },
  openFiles: () => ipcRenderer.invoke('dialog:openFiles'),
  relocateFile: (defaultPath) => ipcRenderer.invoke('dialog:relocateFile', defaultPath),
  openPath: (target) => ipcRenderer.invoke('shell:openPath', target),
  showItemInFolder: (target) => ipcRenderer.invoke('shell:showItem', target),
  stat: (target) => ipcRenderer.invoke('fs:stat', target),
  loadState: () => ipcRenderer.invoke('state:load'),
  saveState: (state) => ipcRenderer.invoke('state:save', state),
  openNoteWindow: (note) => ipcRenderer.invoke('note:openWindow', note),
  openMindWindow: (note) => ipcRenderer.invoke('mind:openWindow', note),
  openWorkbookPinWindow: (pin) => ipcRenderer.invoke('wbpin:openWindow', pin),
  pickWorkbookXlsx: () => ipcRenderer.invoke('workbook:pickXlsx'),
  readWorkbookXlsx: (filePath) => ipcRenderer.invoke('workbook:readXlsx', filePath),
  exportWorkbookXlsx: (payload) => ipcRenderer.invoke('workbook:exportXlsx', payload),
  createWpsFile: (options) => ipcRenderer.invoke('note:createFile', options),
  getIconState: () => ipcRenderer.invoke('icon:getState'),
  pickIcon: () => ipcRenderer.invoke('icon:pick'),
  applyIcon: (filePath) => ipcRenderer.invoke('icon:apply', filePath),
  resetIcon: () => ipcRenderer.invoke('icon:reset'),
  restartApp: () => ipcRenderer.invoke('app:restart'),
  runScript: (payload) => ipcRenderer.invoke('script:run', payload),
  collectScriptResults: (payload) => ipcRenderer.invoke('script:collect', payload),
  searchFileContents: (paths) => ipcRenderer.invoke('search:fileContents', paths),
  trackingStart: (payload) => ipcRenderer.invoke('tracking:start', payload),
  trackingState: () => ipcRenderer.invoke('tracking:state'),
  trackingCopyBatch: () => ipcRenderer.invoke('tracking:copyBatch'),
  trackingNextBatch: () => ipcRenderer.invoke('tracking:nextBatch'),
  trackingParse: (text) => ipcRenderer.invoke('tracking:results', text),
  trackingOpenPage: () => ipcRenderer.invoke('tracking:openExternal'),
  trackingUpsTest: (payload) => ipcRenderer.invoke('tracking:upsTest', payload),
  trackingUpsQuery: (payload) => ipcRenderer.invoke('tracking:upsQuery', payload),
  openExternalUrl: (url) => ipcRenderer.invoke('shell:openExternal', url),
  onTrackingUpsProgress: (callback) => {
    const listener = (_event, payload) => callback(payload);
    ipcRenderer.on('tracking:upsProgress', listener);
    return () => ipcRenderer.removeListener('tracking:upsProgress', listener);
  },
  onTrackingState: (callback) => {
    const listener = (_event, payload) => callback(payload);
    ipcRenderer.on('tracking:state', listener);
    return () => ipcRenderer.removeListener('tracking:state', listener);
  },
  onTrackingResults: (callback) => {
    const listener = (_event, payload) => callback(payload);
    ipcRenderer.on('tracking:results', listener);
    return () => ipcRenderer.removeListener('tracking:results', listener);
  },
  onNoteUpdate: (callback) => {
    const listener = (_event, payload) => callback(payload);
    ipcRenderer.on('note:window-update', listener);
    return () => ipcRenderer.removeListener('note:window-update', listener);
  }
});
