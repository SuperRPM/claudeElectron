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
ipcMain.handle('select-file', async (event, fileType = 'audio') => {
  let filters;

  if (fileType === 'pdf') {
    filters = [
      { name: 'PDF Files', extensions: ['pdf'] },
      { name: 'All Files', extensions: ['*'] }
    ];
  } else {
    filters = [
      { name: 'Audio Files', extensions: ['mp3', 'm4a', 'wav', 'aac', 'flac', 'ogg', 'wma'] },
      { name: 'All Files', extensions: ['*'] }
    ];
  }

  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ['openFile'],
    filters: filters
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

// Ghostscript 설치 확인
ipcMain.handle('check-ghostscript', async () => {
  return new Promise((resolve) => {
    // Windows에서 일반적인 Ghostscript 경로들 확인
    const possiblePaths = [
      'C:\\gs\\bin\\gswin64c.exe',
      'C:\\Program Files\\gs\\gs10.04.0\\bin\\gswin64c.exe',
      'C:\\Program Files\\gs\\gs10.03.1\\bin\\gswin64c.exe',
      'C:\\Program Files\\gs\\gs10.03.0\\bin\\gswin64c.exe',
      'C:\\Program Files\\gs\\gs10.02.1\\bin\\gswin64c.exe',
      'C:\\Program Files (x86)\\gs\\gs10.04.0\\bin\\gswin32c.exe',
    ];

    for (const gsPath of possiblePaths) {
      if (fs.existsSync(gsPath)) {
        resolve({ installed: true, path: gsPath });
        return;
      }
    }

    resolve({ installed: false, path: null });
  });
});

// PDF 압축 핸들러
ipcMain.handle('compress-pdf', async (event, { inputPath, quality, outputPath }) => {
  return new Promise(async (resolve, reject) => {
    // Ghostscript 경로 확인
    const possiblePaths = [
      'C:\\gs\\bin\\gswin64c.exe',
      'C:\\Program Files\\gs\\gs10.04.0\\bin\\gswin64c.exe',
      'C:\\Program Files\\gs\\gs10.03.1\\bin\\gswin64c.exe',
      'C:\\Program Files\\gs\\gs10.03.0\\bin\\gswin64c.exe',
      'C:\\Program Files\\gs\\gs10.02.1\\bin\\gswin64c.exe',
      'C:\\Program Files (x86)\\gs\\gs10.04.0\\bin\\gswin32c.exe',
    ];

    let gsPath = null;
    for (const path of possiblePaths) {
      if (fs.existsSync(path)) {
        gsPath = path;
        break;
      }
    }

    if (!gsPath) {
      reject(new Error('Ghostscript가 설치되어 있지 않습니다. C:\\gs\\bin\\gswin64c.exe 경로에 설치해주세요.'));
      return;
    }

    const gsCheck = { installed: true, path: gsPath };

    if (!gsCheck.installed) {
      reject(new Error('Ghostscript가 설치되어 있지 않습니다. C:\\gs\\bin\\gswin64c.exe 경로에 설치해주세요.'));
      return;
    }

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
    const outputFilename = `${nameWithoutExt}_compressed${ext}`;
    const fullOutputPath = path.join(outputPath, outputFilename);

    // 원본 파일 크기
    const originalSize = fs.statSync(inputPath).size / (1024 * 1024);

    // Ghostscript 명령어 실행
    const gs = spawn(gsCheck.path, [
      '-sDEVICE=pdfwrite',
      '-dCompatibilityLevel=1.4',
      `-dPDFSETTINGS=${quality}`,
      '-dNOPAUSE',
      '-dQUIET',
      '-dBATCH',
      `-sOutputFile=${fullOutputPath}`,
      inputPath
    ]);

    let stderr = '';

    gs.stderr.on('data', (data) => {
      stderr += data.toString();
    });

    gs.on('close', (code) => {
      if (code === 0 && fs.existsSync(fullOutputPath)) {
        const compressedSize = fs.statSync(fullOutputPath).size / (1024 * 1024);
        const reduction = ((originalSize - compressedSize) / originalSize) * 100;

        resolve({
          success: true,
          outputPath: fullOutputPath,
          originalSize: originalSize.toFixed(2),
          compressedSize: compressedSize.toFixed(2),
          reduction: reduction.toFixed(1)
        });
      } else {
        reject(new Error(`PDF 압축 실패 (코드: ${code})\n${stderr}`));
      }
    });

    gs.on('error', (err) => {
      reject(new Error(`Ghostscript 실행 오류: ${err.message}`));
    });
  });
});
