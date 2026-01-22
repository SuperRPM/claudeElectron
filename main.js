const { app, BrowserWindow, ipcMain, dialog } = require('electron');
const path = require('path');
const { spawn } = require('child_process');
const fs = require('fs');

let mainWindow;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true,
    },
    resizable: true,
    icon: path.join(__dirname, 'icon.ico')
  });

  mainWindow.loadFile('index.html');

  // 개발 모드에서는 DevTools를 독립 창으로 열기
  // mainWindow.webContents.openDevTools({ mode: 'detach' });
}

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  }
});

// FFmpeg 실행 핸들러
ipcMain.handle('execute-ffmpeg', async (event, { inputPath, startTime, endTime, outputPath }) => {
  return new Promise((resolve, reject) => {
    // 출력 디렉토리가 없으면 생성
    if (!fs.existsSync(outputPath)) {
      try {
        fs.mkdirSync(outputPath, { recursive: true });
      } catch (err) {
        reject(new Error(`출력 폴더 생성 실패: ${err.message}`));
        return;
      }
    }

    // 출력 파일명 생성
    const inputFilename = path.basename(inputPath);
    const ext = path.extname(inputFilename);
    const nameWithoutExt = path.basename(inputFilename, ext);
    const outputFilename = `${nameWithoutExt}_edited${ext}`;
    const fullOutputPath = path.join(outputPath, outputFilename);

    // FFmpeg 명령어 실행
    const ffmpeg = spawn('ffmpeg', [
      '-i', inputPath,
      '-ss', startTime,
      '-to', endTime,
      '-c', 'copy',
      '-y', // 덮어쓰기
      fullOutputPath
    ]);

    let stderr = '';

    ffmpeg.stderr.on('data', (data) => {
      stderr += data.toString();
      // FFmpeg 진행 상황 파싱 (time=00:00:00.00 형식)
      const timeMatch = stderr.match(/time=(\d{2}):(\d{2}):(\d{2}\.\d{2})/);
      if (timeMatch) {
        const currentTime = timeMatch[0].replace('time=', '');
        event.sender.send('ffmpeg-progress', currentTime);
      }
    });

    ffmpeg.on('close', (code) => {
      if (code === 0) {
        resolve({ success: true, outputPath: fullOutputPath });
      } else {
        reject(new Error(`FFmpeg 실행 실패 (코드: ${code})\n${stderr}`));
      }
    });

    ffmpeg.on('error', (err) => {
      reject(new Error(`FFmpeg 실행 오류: ${err.message}`));
    });
  });
});

// 프로젝트 경로 반환
ipcMain.handle('get-project-path', async () => {
  return __dirname;
});

// 파일 선택 다이얼로그
ipcMain.handle('select-file', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ['openFile'],
    filters: [
      { name: 'Audio Files', extensions: ['mp3', 'm4a', 'wav', 'aac', 'flac', 'ogg', 'wma'] },
      { name: 'All Files', extensions: ['*'] }
    ]
  });

  if (!result.canceled && result.filePaths.length > 0) {
    return result.filePaths[0];
  }
  return null;
});

// 출력 폴더 선택 다이얼로그
ipcMain.handle('select-output-folder', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ['openDirectory']
  });

  if (!result.canceled && result.filePaths.length > 0) {
    return result.filePaths[0];
  }
  return null;
});

// 파일 탐색기에서 폴더 열기
ipcMain.handle('open-folder', async (event, folderPath) => {
  const { shell } = require('electron');
  shell.showItemInFolder(folderPath);
});

// FFmpeg 설치 확인
ipcMain.handle('check-ffmpeg', async () => {
  return new Promise((resolve) => {
    const ffmpeg = spawn('ffmpeg', ['-version']);

    ffmpeg.on('close', (code) => {
      resolve(code === 0);
    });

    ffmpeg.on('error', () => {
      resolve(false);
    });
  });
});
