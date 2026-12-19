const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('pulse', {
  icon: () => ipcRenderer.invoke('app-icon'),
  version: () => ipcRenderer.invoke('app-version')
});
