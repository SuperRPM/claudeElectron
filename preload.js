const { contextBridge, ipcRenderer, webUtils } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  executeFfmpeg: (params) => ipcRenderer.invoke('execute-ffmpeg', params),
  compressPdf: (params) => ipcRenderer.invoke('compress-pdf', params),
  convertMdToTxt: (params) => ipcRenderer.invoke('convert-md-to-txt', params),
  convertMdToPdf: (params) => ipcRenderer.invoke('convert-md-to-pdf', params),
  getProjectPath: () => ipcRenderer.invoke('get-project-path'),
  selectFile: (fileType) => ipcRenderer.invoke('select-file', fileType),
  selectMultipleFiles: (fileType) => ipcRenderer.invoke('select-multiple-files', fileType),
  selectOutputFolder: () => ipcRenderer.invoke('select-output-folder'),
  openFolder: (path) => ipcRenderer.invoke('open-folder', path),
  checkFfmpeg: () => ipcRenderer.invoke('check-ffmpeg'),
  checkGhostscript: () => ipcRenderer.invoke('check-ghostscript'),
  onFfmpegProgress: (callback) => ipcRenderer.on('ffmpeg-progress', callback),
  getPathForFile: (file) => webUtils.getPathForFile(file),
  checkOllama: () => ipcRenderer.invoke('check-ollama'),
  startOllama: () => ipcRenderer.invoke('start-ollama'),
  translateXlsx: (params) => ipcRenderer.invoke('translate-xlsx', params),
  onXlsxProgress: (callback) => ipcRenderer.on('xlsx-translation-progress', callback)
});
