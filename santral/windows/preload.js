const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('hyMasaustu', {
  istek: (o) => ipcRenderer.invoke('hy-istek', o),
  gelenArama: (ad) => ipcRenderer.send('gelen-arama', ad),
  aramaBitti: () => ipcRenderer.send('arama-bitti'),
});
