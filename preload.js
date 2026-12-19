const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('pulse', {
  version: () => ipcRenderer.invoke('app-version')
});
