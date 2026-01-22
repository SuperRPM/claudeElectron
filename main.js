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
      enableRemoteModule: false,
      sandbox: false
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

// 파일 선택 다이얼로그 (단일)
ipcMain.handle('select-file', async (event, fileType = 'audio') => {
  let filters;

  if (fileType === 'pdf') {
    filters = [
      { name: 'PDF Files', extensions: ['pdf'] },
      { name: 'All Files', extensions: ['*'] }
    ];
  } else if (fileType === 'markdown') {
    filters = [
      { name: 'Markdown Files', extensions: ['md', 'markdown'] },
      { name: 'All Files', extensions: ['*'] }
    ];
  } else if (fileType === 'xlsx') {
    filters = [
      { name: 'Excel Files', extensions: ['xlsx', 'xls'] },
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

// 파일 선택 다이얼로그 (다중)
ipcMain.handle('select-multiple-files', async (event, fileType = 'markdown') => {
  let filters;

  if (fileType === 'markdown') {
    filters = [
      { name: 'Markdown Files', extensions: ['md', 'markdown'] },
      { name: 'All Files', extensions: ['*'] }
    ];
  } else {
    filters = [
      { name: 'All Files', extensions: ['*'] }
    ];
  }

  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ['openFile', 'multiSelections'],
    filters: filters
  });

  if (!result.canceled && result.filePaths.length > 0) {
    return result.filePaths;
  }
  return [];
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

// 드래그 드롭된 파일 경로 가져오기
ipcMain.handle('get-file-path', async (event, file) => {
  // file 객체에서 path 추출
  return file;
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

// 마크다운 변환 핸들러 (TXT)
ipcMain.handle('convert-md-to-txt', async (event, { inputPaths, outputPath }) => {
  return new Promise(async (resolve, reject) => {
    try {
      // 출력 디렉토리가 없으면 생성
      if (!fs.existsSync(outputPath)) {
        fs.mkdirSync(outputPath, { recursive: true });
      }

      const results = [];

      for (const inputPath of inputPaths) {
        try {
          // 파일 읽기
          let content;
          try {
            content = fs.readFileSync(inputPath, 'utf-8');
          } catch (err) {
            content = fs.readFileSync(inputPath, { encoding: 'latin1' });
          }

          // 출력 파일명 생성
          const inputFilename = path.basename(inputPath);
          const nameWithoutExt = path.basename(inputFilename, path.extname(inputFilename));
          const outputFilename = `${nameWithoutExt}.txt`;
          const fullOutputPath = path.join(outputPath, outputFilename);

          // TXT 파일로 저장
          fs.writeFileSync(fullOutputPath, content, 'utf-8');

          results.push({
            success: true,
            fileName: inputFilename,
            outputPath: fullOutputPath
          });
        } catch (err) {
          results.push({
            success: false,
            fileName: path.basename(inputPath),
            error: err.message
          });
        }
      }

      resolve(results);
    } catch (error) {
      reject(new Error(`마크다운 변환 실패: ${error.message}`));
    }
  });
});

// 마크다운 변환 핸들러 (PDF)
ipcMain.handle('convert-md-to-pdf', async (event, { inputPaths, outputPath }) => {
  return new Promise(async (resolve, reject) => {
    try {
      // Python과 playwright 설치 확인
      const pythonCheck = spawn('python', ['--version']);

      pythonCheck.on('error', () => {
        reject(new Error('Python이 설치되어 있지 않습니다. Python 3.x를 설치해주세요.'));
        return;
      });

      // 출력 디렉토리가 없으면 생성
      if (!fs.existsSync(outputPath)) {
        fs.mkdirSync(outputPath, { recursive: true });
      }

      // Python 스크립트 생성
      const pythonScript = `
import sys
import os
import markdown

def convert_md_to_html(md_path, output_path):
    try:
        with open(md_path, 'r', encoding='utf-8') as f:
            md_content = f.read()
    except:
        with open(md_path, 'r', encoding='cp949') as f:
            md_content = f.read()

    md = markdown.Markdown(extensions=['tables', 'fenced_code', 'nl2br', 'extra'])
    html_body = md.convert(md_content)

    html_template = f'''<!DOCTYPE html>
<html>
<head>
    <meta charset="UTF-8">
    <style>
        body {{ font-family: 'Malgun Gothic', sans-serif; font-size: 11pt; line-height: 1.6; margin: 2cm; }}
        h1, h2, h3 {{ margin-top: 1.5em; margin-bottom: 0.5em; font-weight: bold; }}
        table {{ border-collapse: collapse; width: 100%; margin: 1em 0; }}
        th, td {{ border: 1px solid #ddd; padding: 8px; }}
        th {{ background-color: #f2f2f2; }}
    </style>
</head>
<body>{html_body}</body>
</html>'''

    with open(output_path, 'w', encoding='utf-8') as f:
        f.write(html_template)

if __name__ == '__main__':
    convert_md_to_html(sys.argv[1], sys.argv[2])
`;

      const scriptPath = path.join(__dirname, 'md_converter_temp.py');
      fs.writeFileSync(scriptPath, pythonScript, 'utf-8');

      const results = [];

      for (const inputPath of inputPaths) {
        try {
          const inputFilename = path.basename(inputPath);
          const nameWithoutExt = path.basename(inputFilename, path.extname(inputFilename));
          const htmlFilename = `${nameWithoutExt}_temp.html`;
          const htmlPath = path.join(outputPath, htmlFilename);
          const pdfFilename = `${nameWithoutExt}.pdf`;
          const pdfPath = path.join(outputPath, pdfFilename);

          // Python으로 HTML 생성
          await new Promise((resolve2, reject2) => {
            const python = spawn('python', [scriptPath, inputPath, htmlPath]);

            python.on('close', (code) => {
              if (code === 0) resolve2();
              else reject2(new Error(`HTML 생성 실패 (코드: ${code})`));
            });

            python.on('error', (err) => {
              reject2(new Error(`Python 실행 오류: ${err.message}`));
            });
          });

          // Puppeteer 대신 간단한 HTML to PDF (Electron의 printToPDF 사용)
          const { BrowserWindow } = require('electron');
          const win = new BrowserWindow({ show: false });
          await win.loadFile(htmlPath);

          const pdfData = await win.webContents.printToPDF({
            pageSize: 'A4',
            margins: {
              top: 0.4,
              bottom: 0.4,
              left: 0.4,
              right: 0.4
            },
            printBackground: true
          });

          fs.writeFileSync(pdfPath, pdfData);
          win.close();

          // 임시 HTML 삭제
          try {
            fs.unlinkSync(htmlPath);
          } catch (e) {}

          results.push({
            success: true,
            fileName: inputFilename,
            outputPath: pdfPath
          });

        } catch (err) {
          results.push({
            success: false,
            fileName: path.basename(inputPath),
            error: err.message
          });
        }
      }

      // 임시 Python 스크립트 삭제
      try {
        fs.unlinkSync(scriptPath);
      } catch (e) {}

      resolve(results);

    } catch (error) {
      reject(new Error(`마크다운 PDF 변환 실패: ${error.message}`));
    }
  });
});

// ==================== XLSX 번역 기능 ====================

// Ollama 연결 확인
ipcMain.handle('check-ollama', async () => {
  return new Promise((resolve) => {
    try {
      const http = require('http');
      const options = {
        hostname: 'localhost',
        port: 11434,
        path: '/api/tags',
        method: 'GET',
        timeout: 5000
      };

      const req = http.request(options, (res) => {
        if (res.statusCode === 200) {
          let data = '';
          res.on('data', (chunk) => {
            data += chunk;
          });
          res.on('end', () => {
            try {
              const json = JSON.parse(data);
              const models = json.models || [];
              const modelNames = models.map(m => m.name || '').filter(n => n);
              resolve({ connected: true, models: modelNames });
            } catch (e) {
              resolve({ connected: false, error: 'JSON 파싱 오류' });
            }
          });
        } else {
          resolve({ connected: false, error: `서버 응답 오류 (status: ${res.statusCode})` });
        }
      });

      req.on('timeout', () => {
        req.destroy();
        resolve({ connected: false, error: '응답 시간 초과' });
      });

      req.on('error', (err) => {
        resolve({ connected: false, error: '연결 실패' });
      });

      req.end();
    } catch (err) {
      resolve({ connected: false, error: err.message });
    }
  });
});

// XLSX 번역 실행
ipcMain.handle('translate-xlsx', async (event, { inputPath, sheetCount, outputPath }) => {
  return new Promise((resolve, reject) => {
    // Python 스크립트 경로 (프로젝트 루트의 copy_sheets.py 사용)
    const pythonScript = path.join(__dirname, 'copy_sheets.py');

    if (!fs.existsSync(pythonScript)) {
      reject(new Error(`Python 스크립트를 찾을 수 없습니다: ${pythonScript}`));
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

    // 입력 파일을 출력 폴더로 복사
    const inputFileName = path.basename(inputPath);
    const tempInputPath = path.join(outputPath, inputFileName);

    try {
      fs.copyFileSync(inputPath, tempInputPath);
    } catch (err) {
      reject(new Error(`파일 복사 실패: ${err.message}`));
      return;
    }

    // 명령행 인자 구성 (복사된 파일 경로 사용)
    const args = [pythonScript, tempInputPath];
    if (sheetCount !== 'all') {
      args.push(sheetCount);
    }

    console.log(`Executing: python ${args.join(' ')}`);

    const python = spawn('python', args, {
      cwd: outputPath,
      env: { ...process.env, PYTHONIOENCODING: 'utf-8' }
    });

    let stdout = '';
    let stderr = '';

    python.stdout.on('data', (data) => {
      const output = data.toString('utf8');
      stdout += output;
      console.log(output);

      // 진행 상황을 렌더러로 전송
      event.sender.send('xlsx-translation-progress', output);
    });

    python.stderr.on('data', (data) => {
      const output = data.toString('utf8');
      stderr += output;
      console.error(output);
    });

    python.on('close', (code) => {
      if (code === 0) {
        // 임시 입력 파일 삭제
        try {
          fs.unlinkSync(tempInputPath);
        } catch (e) {
          console.log('임시 파일 삭제 실패:', e.message);
        }

        // 출력 파일 경로
        const baseNameMatch = path.basename(inputPath, path.extname(inputPath));
        const outputFilePath = path.join(outputPath, `${baseNameMatch}_번역.xlsx`);

        resolve({
          success: true,
          outputPath: outputFilePath,
          stdout: stdout,
          stderr: stderr
        });
      } else {
        // 임시 파일 삭제
        try {
          fs.unlinkSync(tempInputPath);
        } catch (e) {}

        reject(new Error(`Python 스크립트 실행 실패 (코드: ${code})\n${stderr || stdout}`));
      }
    });

    python.on('error', (err) => {
      // 임시 파일 삭제
      try {
        fs.unlinkSync(tempInputPath);
      } catch (e) {}

      reject(new Error(`Python 실행 오류: ${err.message}`));
    });
  });
});

// Ollama 서버 시작
ipcMain.handle('start-ollama', async () => {
  return new Promise((resolve) => {
    try {
      if (process.platform === 'win32') {
        // Windows: 백그라운드에서 ollama serve 실행
        spawn('ollama', ['serve'], {
          detached: true,
          stdio: 'ignore',
          shell: true
        }).unref();
      } else {
        // Linux/Mac
        spawn('ollama', ['serve'], {
          detached: true,
          stdio: 'ignore'
        }).unref();
      }

      // 3초 대기 후 연결 확인
      setTimeout(async () => {
        const http = require('http');
        const options = {
          hostname: 'localhost',
          port: 11434,
          path: '/api/tags',
          method: 'GET',
          timeout: 5000
        };

        const req = http.request(options, (res) => {
          if (res.statusCode === 200) {
            resolve({ success: true, message: 'Ollama 서버가 시작되었습니다.' });
          } else {
            resolve({ success: false, message: '서버 시작 확인 실패' });
          }
        });

        req.on('error', () => {
          resolve({ success: false, message: '서버 연결 실패' });
        });

        req.on('timeout', () => {
          req.destroy();
          resolve({ success: false, message: '응답 시간 초과' });
        });

        req.end();
      }, 3000);

    } catch (err) {
      resolve({ success: false, message: err.message });
    }
  });
});
