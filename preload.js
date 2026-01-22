const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  executeFfmpeg: (params) => ipcRenderer.invoke('execute-ffmpeg', params),
  getProjectPath: () => ipcRenderer.invoke('get-project-path'),
  selectFile: () => ipcRenderer.invoke('select-file'),
  selectOutputFolder: () => ipcRenderer.invoke('select-output-folder'),
  openFolder: (path) => ipcRenderer.invoke('open-folder', path),
  checkFfmpeg: () => ipcRenderer.invoke('check-ffmpeg'),
  onFfmpegProgress: (callback) => ipcRenderer.on('ffmpeg-progress', callback)
});
