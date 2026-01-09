const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('electron', { ipcRenderer });

contextBridge.exposeInMainWorld('win', {
  minimize: () => ipcRenderer.invoke('win:minimize'),
  close:    () => ipcRenderer.invoke('win:close'),
});
