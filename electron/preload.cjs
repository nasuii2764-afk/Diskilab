const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('diskiDesktop', {
  isElectron: true,
  listSources: () => ipcRenderer.invoke('sources:list'),
  selectSource: (id) => ipcRenderer.invoke('sources:select', id),
  getVersion: () => ipcRenderer.invoke('app:version'),
  macroFind: (processName) => ipcRenderer.invoke('macro:find', processName),
  macroFocus: () => ipcRenderer.invoke('macro:focus'),
  macroGeometry: () => ipcRenderer.invoke('macro:geometry'),
  macroIsElevated: () => ipcRenderer.invoke('macro:is-elevated'),
  macroClick: (x, y) => ipcRenderer.invoke('macro:click', x, y),
  macroDrag: (x1, y1, x2, y2, durationMs) =>
    ipcRenderer.invoke('macro:drag', { x1, y1, x2, y2, durationMs }),
  macroWheel: (x, y, delta, count, delayMs) =>
    ipcRenderer.invoke('macro:wheel', { x, y, delta, count, delayMs }),
  macroCapture: (x, y, width, height) =>
    ipcRenderer.invoke('macro:capture', { x, y, width, height }),
  macroPixel: (x, y) => ipcRenderer.invoke('macro:pixel', x, y),
  macroSignature: (x, y, width, height) =>
    ipcRenderer.invoke('macro:signature', { x, y, width, height }),
  macroSetRunning: (running) => ipcRenderer.invoke('macro:set-running', running),
  scannerLaunch: () => ipcRenderer.invoke('scanner:launch'),
  scannerStop: () => ipcRenderer.invoke('scanner:stop'),
  scannerIsRunning: () => ipcRenderer.invoke('scanner:running'),
  scannerPath: () => ipcRenderer.invoke('scanner:path'),
  scannerPickFolder: () => ipcRenderer.invoke('scanner:pickFolder'),
  scannerReadFolder: (folderPath) => ipcRenderer.invoke('scanner:readFolder', folderPath),
  onMacroStop: (callback) => {
    const listener = () => {
      try {
        callback();
      } catch {
        // ignore callback errors
      }
    };
    ipcRenderer.on('macro:stop-requested', listener);
    return () => ipcRenderer.removeListener('macro:stop-requested', listener);
  },
});
