const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('studio', { call: (channel, data) => ipcRenderer.invoke(channel, data) });
