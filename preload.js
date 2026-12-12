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
  onNoteUpdate: (callback) => {
    const listener = (_event, payload) => callback(payload);
    ipcRenderer.on('note:window-update', listener);
    return () => ipcRenderer.removeListener('note:window-update', listener);
  }
});
