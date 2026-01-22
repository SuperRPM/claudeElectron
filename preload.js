const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  executeFfmpeg: (params) => ipcRenderer.invoke('execute-ffmpeg', params),
  compressPdf: (params) => ipcRenderer.invoke('compress-pdf', params),
  getProjectPath: () => ipcRenderer.invoke('get-project-path'),
  selectFile: (fileType) => ipcRenderer.invoke('select-file', fileType),
  selectOutputFolder: () => ipcRenderer.invoke('select-output-folder'),
  openFolder: (path) => ipcRenderer.invoke('open-folder', path),
  checkFfmpeg: () => ipcRenderer.invoke('check-ffmpeg'),
  checkGhostscript: () => ipcRenderer.invoke('check-ghostscript'),
  onFfmpegProgress: (callback) => ipcRenderer.on('ffmpeg-progress', callback)
});
