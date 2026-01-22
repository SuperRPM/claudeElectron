let selectedFile = null;
let outputDirectory = null;
let selectedPdfFile = null;
let pdfOutputDirectory = null;

// 공통 DOM 요소
const audioTab = document.getElementById('audioTab');
const pdfTab = document.getElementById('pdfTab');
const audioSection = document.getElementById('audioSection');
const pdfSection = document.getElementById('pdfSection');

// 오디오 편집 DOM 요소
const dropZone = document.getElementById('dropZone');
const fileInput = document.getElementById('fileInput');
const fileInfo = document.getElementById('fileInfo');
const fileName = document.getElementById('fileName');

const startHour = document.getElementById('startHour');
const startMinute = document.getElementById('startMinute');
const startSecond = document.getElementById('startSecond');

const endHour = document.getElementById('endHour');
const endMinute = document.getElementById('endMinute');
const endSecond = document.getElementById('endSecond');

const outputPath = document.getElementById('outputPath');
const outputSection = document.getElementById('outputSection');
const editBtn = document.getElementById('editBtn');

const progressSection = document.getElementById('progressSection');
const progressBar = document.getElementById('progressBar');
const progressText = document.getElementById('progressText');
const statusMessage = document.getElementById('statusMessage');

// PDF 압축 DOM 요소
const pdfDropZone = document.getElementById('pdfDropZone');
const pdfFileInfo = document.getElementById('pdfFileInfo');
const pdfFileName = document.getElementById('pdfFileName');
const qualitySelect = document.getElementById('qualitySelect');
const pdfOutputPath = document.getElementById('pdfOutputPath');
const pdfOutputSection = document.getElementById('pdfOutputSection');
const compressBtn = document.getElementById('compressBtn');
const pdfProgressSection = document.getElementById('pdfProgressSection');
const pdfStatusMessage = document.getElementById('pdfStatusMessage');

// FFmpeg 설치 확인
window.electronAPI.checkFfmpeg().then(isInstalled => {
  if (!isInstalled) {
    showStatus('error', '⚠️ FFmpeg가 설치되어 있지 않습니다. FFmpeg를 설치하고 PATH에 추가해주세요.');
  }
});

// 드래그 앤 드롭 이벤트
dropZone.addEventListener('click', async () => {
  const filePath = await window.electronAPI.selectFile('audio');

  if (filePath) {
    // 파일 경로에서 파일명 추출
    const fileName = filePath.split(/[\\/]/).pop();
    const file = { path: filePath, name: fileName };
    handleFileSelect(file);
  }
});

dropZone.addEventListener('dragover', (e) => {
  e.preventDefault();
  dropZone.classList.add('drag-over');
});

dropZone.addEventListener('dragleave', () => {
  dropZone.classList.remove('drag-over');
});

dropZone.addEventListener('drop', (e) => {
  e.preventDefault();
  dropZone.classList.remove('drag-over');

  const files = e.dataTransfer.files;
  if (files.length > 0) {
    const file = files[0];

    // Electron의 webUtils를 사용하여 파일 경로 가져오기
    try {
      const filePath = window.electronAPI.getPathForFile(file);
      const fileObj = { path: filePath, name: file.name };
      handleFileSelect(fileObj);
    } catch (err) {
      showStatus('error', '⚠️ 파일 경로를 가져올 수 없습니다. 드롭 영역을 클릭하여 파일을 선택해주세요.');
    }
  }
});

// 파일 선택 처리
async function handleFileSelect(file) {
  // 오디오 파일 검증
  const audioExtensions = ['mp3', 'm4a', 'wav', 'aac', 'flac', 'ogg', 'wma'];
  const ext = file.name.split('.').pop().toLowerCase();

  if (!audioExtensions.includes(ext)) {
    showStatus('error', '⚠️ 지원하지 않는 파일 형식입니다. 오디오 파일을 선택해주세요.');
    return;
  }

  // file.path가 없는 경우 (보안상의 이유) 메인 프로세스에서 경로 가져오기
  let filePath = file.path;

  if (!filePath) {
    showStatus('error', '⚠️ 파일 경로를 가져올 수 없습니다. 찾아보기 버튼으로 파일을 선택해주세요.');
    return;
  }

  selectedFile = filePath;
  fileName.textContent = file.name;
  fileInfo.style.display = 'flex';

  // 출력 경로를 프로젝트 디렉토리의 audited 폴더로 설정
  const projectPath = await window.electronAPI.getProjectPath();
  outputDirectory = projectPath + (projectPath.includes('\\') ? '\\' : '/') + 'audited';
  outputPath.value = outputDirectory;
  outputSection.style.display = 'block';

  // 편집 버튼 활성화
  editBtn.disabled = false;

  showStatus('info', '✓ 파일이 선택되었습니다. 시간을 설정하고 편집을 시작하세요.\n출력: ./audited 폴더');
}

// 출력 폴더 선택 기능 제거 (./audited 폴더로 고정)

// 시간 입력 포맷팅 (2자리 숫자)
[startHour, startMinute, startSecond, endHour, endMinute, endSecond].forEach(input => {
  input.addEventListener('blur', function() {
    if (this.value && this.value.length === 1) {
      this.value = '0' + this.value;
    }
  });
});

// 시간 형식 변환 (HH:MM:SS)
function formatTime(hour, minute, second) {
  const h = String(hour.value || 0).padStart(2, '0');
  const m = String(minute.value || 0).padStart(2, '0');
  const s = String(second.value || 0).padStart(2, '0');
  return `${h}:${m}:${s}`;
}

// 시간 유효성 검증
function validateTimes() {
  const start = formatTime(startHour, startMinute, startSecond);
  const end = formatTime(endHour, endMinute, endSecond);

  const startSeconds = timeToSeconds(start);
  const endSeconds = timeToSeconds(end);

  if (startSeconds >= endSeconds) {
    showStatus('error', '⚠️ 시작 시간은 종료 시간보다 작아야 합니다.');
    return false;
  }

  if (endSeconds === 0) {
    showStatus('error', '⚠️ 종료 시간을 설정해주세요.');
    return false;
  }

  return true;
}

// 시간을 초로 변환
function timeToSeconds(timeStr) {
  const [h, m, s] = timeStr.split(':').map(Number);
  return h * 3600 + m * 60 + s;
}

// 편집 시작
editBtn.addEventListener('click', async () => {
  if (!selectedFile) {
    showStatus('error', '⚠️ 파일을 선택해주세요.');
    return;
  }

  if (!validateTimes()) {
    return;
  }

  if (!outputDirectory) {
    showStatus('error', '⚠️ 출력 경로를 선택해주세요.');
    return;
  }

  // UI 상태 변경
  editBtn.disabled = true;
  progressSection.style.display = 'block';
  statusMessage.style.display = 'none';
  progressBar.style.width = '0%';
  progressText.textContent = '0%';

  const startTime = formatTime(startHour, startMinute, startSecond);
  const endTime = formatTime(endHour, endMinute, endSecond);

  try {
    showStatus('info', '⏳ 편집 중입니다. 잠시만 기다려주세요...');

    // FFmpeg 실행
    const result = await window.electronAPI.executeFfmpeg({
      inputPath: selectedFile,
      startTime: startTime,
      endTime: endTime,
      outputPath: outputDirectory
    });

    // 완료
    progressBar.style.width = '100%';
    progressText.textContent = '100%';

    showStatus('success', `✅ 편집이 완료되었습니다!\n출력 파일: ${result.outputPath}`);

    // 출력 폴더 열기 버튼 추가
    const openFolderBtn = document.createElement('button');
    openFolderBtn.textContent = '📁 출력 폴더 열기';
    openFolderBtn.className = 'browse-btn';
    openFolderBtn.style.marginTop = '12px';
    openFolderBtn.onclick = () => {
      window.electronAPI.openFolder(result.outputPath);
    };

    statusMessage.appendChild(document.createElement('br'));
    statusMessage.appendChild(openFolderBtn);

  } catch (error) {
    console.error(error);
    showStatus('error', `❌ 편집 실패: ${error.message}`);
    progressSection.style.display = 'none';
  } finally {
    editBtn.disabled = false;
  }
});

// FFmpeg 진행 상황 수신
window.electronAPI.onFfmpegProgress((event, time) => {
  // 진행률 계산 (간단한 추정)
  const endTime = formatTime(endHour, endMinute, endSecond);
  const startTime = formatTime(startHour, startMinute, startSecond);

  const totalSeconds = timeToSeconds(endTime) - timeToSeconds(startTime);
  const currentSeconds = timeToSeconds(time);

  const percentage = Math.min(Math.floor((currentSeconds / totalSeconds) * 100), 99);

  progressBar.style.width = percentage + '%';
  progressText.textContent = percentage + '%';
});

// 상태 메시지 표시
function showStatus(type, message) {
  statusMessage.className = 'status-message ' + type;
  statusMessage.innerHTML = message.replace(/\n/g, '<br>');
  statusMessage.style.display = 'block';
}

function showPdfStatus(type, message) {
  pdfStatusMessage.className = 'status-message ' + type;
  pdfStatusMessage.innerHTML = message.replace(/\n/g, '<br>');
  pdfStatusMessage.style.display = 'block';
}

// ==================== PDF 압축 기능 ====================

// Ghostscript 설치 확인
window.electronAPI.checkGhostscript().then(result => {
  if (!result.installed) {
    showPdfStatus('error', '⚠️ Ghostscript가 설치되어 있지 않습니다. C:\\gs\\bin\\gswin64c.exe 경로에 설치해주세요.');
  }
});

// 탭 전환
audioTab.addEventListener('click', () => {
  audioTab.classList.add('active');
  pdfTab.classList.remove('active');
  markdownTab.classList.remove('active');
  audioSection.style.display = 'block';
  pdfSection.style.display = 'none';
  markdownSection.style.display = 'none';
});

pdfTab.addEventListener('click', () => {
  pdfTab.classList.add('active');
  audioTab.classList.remove('active');
  markdownTab.classList.remove('active');
  pdfSection.style.display = 'block';
  audioSection.style.display = 'none';
  markdownSection.style.display = 'none';
});

// PDF 드래그 앤 드롭 이벤트
pdfDropZone.addEventListener('click', async () => {
  const filePath = await window.electronAPI.selectFile('pdf');

  if (filePath) {
    const fileName = filePath.split(/[\\/]/).pop();
    const file = { path: filePath, name: fileName };
    handlePdfFileSelect(file);
  }
});

pdfDropZone.addEventListener('dragover', (e) => {
  e.preventDefault();
  pdfDropZone.classList.add('drag-over');
});

pdfDropZone.addEventListener('dragleave', () => {
  pdfDropZone.classList.remove('drag-over');
});

pdfDropZone.addEventListener('drop', (e) => {
  e.preventDefault();
  pdfDropZone.classList.remove('drag-over');

  const files = e.dataTransfer.files;
  if (files.length > 0) {
    const file = files[0];

    try {
      const filePath = window.electronAPI.getPathForFile(file);
      const fileObj = { path: filePath, name: file.name };
      handlePdfFileSelect(fileObj);
    } catch (err) {
      showPdfStatus('error', '⚠️ 파일 경로를 가져올 수 없습니다. 드롭 영역을 클릭하여 파일을 선택해주세요.');
    }
  }
});

// PDF 파일 선택 처리
async function handlePdfFileSelect(file) {
  // PDF 파일 검증
  const ext = file.name.split('.').pop().toLowerCase();

  if (ext !== 'pdf') {
    showPdfStatus('error', '⚠️ PDF 파일만 선택할 수 있습니다.');
    return;
  }

  let filePath = file.path;

  if (!filePath) {
    showPdfStatus('error', '⚠️ 파일 경로를 가져올 수 없습니다. 드롭 영역을 클릭하여 파일을 선택해주세요.');
    return;
  }

  selectedPdfFile = filePath;
  pdfFileName.textContent = file.name;
  pdfFileInfo.style.display = 'flex';

  // 출력 경로를 프로젝트 디렉토리의 compactpdf 폴더로 설정
  const projectPath = await window.electronAPI.getProjectPath();
  pdfOutputDirectory = projectPath + (projectPath.includes('\\') ? '\\' : '/') + 'compactpdf';
  pdfOutputPath.value = pdfOutputDirectory;
  pdfOutputSection.style.display = 'block';

  // 압축 버튼 활성화
  compressBtn.disabled = false;

  showPdfStatus('info', '✓ PDF 파일이 선택되었습니다. 압축 품질을 선택하고 압축을 시작하세요.\n출력: ./compactpdf 폴더');
}

// PDF 압축 시작
compressBtn.addEventListener('click', async () => {
  if (!selectedPdfFile) {
    showPdfStatus('error', '⚠️ PDF 파일을 선택해주세요.');
    return;
  }

  if (!pdfOutputDirectory) {
    showPdfStatus('error', '⚠️ 출력 경로를 선택해주세요.');
    return;
  }

  // UI 상태 변경
  compressBtn.disabled = true;
  pdfProgressSection.style.display = 'block';
  pdfStatusMessage.style.display = 'none';

  const quality = qualitySelect.value;

  try {
    showPdfStatus('info', '⏳ PDF 압축 중입니다. 잠시만 기다려주세요...');

    // PDF 압축 실행
    const result = await window.electronAPI.compressPdf({
      inputPath: selectedPdfFile,
      quality: quality,
      outputPath: pdfOutputDirectory
    });

    // 완료
    pdfProgressSection.style.display = 'none';

    showPdfStatus('success',
      `✅ 압축이 완료되었습니다!\n` +
      `원본: ${result.originalSize} MB → 압축: ${result.compressedSize} MB\n` +
      `감소율: ${result.reduction}%\n` +
      `출력 파일: ${result.outputPath}`
    );

    // 출력 폴더 열기 버튼 추가
    const openFolderBtn = document.createElement('button');
    openFolderBtn.textContent = '📁 출력 폴더 열기';
    openFolderBtn.className = 'browse-btn';
    openFolderBtn.style.marginTop = '12px';
    openFolderBtn.onclick = () => {
      window.electronAPI.openFolder(result.outputPath);
    };

    pdfStatusMessage.appendChild(document.createElement('br'));
    pdfStatusMessage.appendChild(openFolderBtn);

  } catch (error) {
    console.error(error);
    showPdfStatus('error', `❌ 압축 실패: ${error.message}`);
    pdfProgressSection.style.display = 'none';
  } finally {
    compressBtn.disabled = false;
  }
});

// ==================== 마크다운 변환 기능 ====================

let selectedMdFiles = [];
let mdOutputDirectory = null;

// 마크다운 DOM 요소
const markdownTab = document.getElementById('markdownTab');
const markdownSection = document.getElementById('markdownSection');
const mdDropZone = document.getElementById('mdDropZone');
const mdFileList = document.getElementById('mdFileList');
const mdFileCount = document.getElementById('mdFileCount');
const mdFileListContainer = document.getElementById('mdFileListContainer');
const mdOutputPath = document.getElementById('mdOutputPath');
const mdOutputSection = document.getElementById('mdOutputSection');
const convertBtn = document.getElementById('convertBtn');
const mdProgressSection = document.getElementById('mdProgressSection');
const mdProgressInfo = document.getElementById('mdProgressInfo');
const mdStatusMessage = document.getElementById('mdStatusMessage');

// 탭 전환 업데이트
markdownTab.addEventListener('click', () => {
  markdownTab.classList.add('active');
  audioTab.classList.remove('active');
  pdfTab.classList.remove('active');
  markdownSection.style.display = 'block';
  audioSection.style.display = 'none';
  pdfSection.style.display = 'none';
});

function showMdStatus(type, message) {
  mdStatusMessage.className = 'status-message ' + type;
  mdStatusMessage.innerHTML = message.replace(/\n/g, '<br>');
  mdStatusMessage.style.display = 'block';
}

// 마크다운 드래그 앤 드롭 이벤트
mdDropZone.addEventListener('click', async () => {
  const filePaths = await window.electronAPI.selectMultipleFiles('markdown');

  if (filePaths.length > 0) {
    handleMdFilesSelect(filePaths);
  }
});

mdDropZone.addEventListener('dragover', (e) => {
  e.preventDefault();
  mdDropZone.classList.add('drag-over');
});

mdDropZone.addEventListener('dragleave', () => {
  mdDropZone.classList.remove('drag-over');
});

mdDropZone.addEventListener('drop', async (e) => {
  e.preventDefault();
  mdDropZone.classList.remove('drag-over');

  const files = e.dataTransfer.files;
  if (files.length > 0) {
    const filePaths = [];
    for (let i = 0; i < files.length; i++) {
      try {
        const filePath = window.electronAPI.getPathForFile(files[i]);
        filePaths.push(filePath);
      } catch (err) {
        console.error('파일 경로 가져오기 실패:', err);
      }
    }

    if (filePaths.length > 0) {
      await handleMdFilesSelect(filePaths);
    } else {
      showMdStatus('error', '⚠️ 파일 경로를 가져올 수 없습니다. 드롭 영역을 클릭하여 파일을 선택해주세요.');
    }
  }
});

// 마크다운 파일 선택 처리
async function handleMdFilesSelect(filePaths) {
  // 마크다운 파일 필터링
  const mdFiles = filePaths.filter(path => {
    const ext = path.split('.').pop().toLowerCase();
    return ext === 'md' || ext === 'markdown';
  });

  if (mdFiles.length === 0) {
    showMdStatus('error', '⚠️ 마크다운 파일(.md)만 선택할 수 있습니다.');
    return;
  }

  selectedMdFiles = mdFiles;

  // 파일 목록 표시
  mdFileCount.textContent = mdFiles.length;
  mdFileListContainer.innerHTML = '';

  mdFiles.forEach((filePath, index) => {
    const fileName = filePath.split(/[\\/]/).pop();
    const fileItem = document.createElement('div');
    fileItem.style.cssText = 'padding: 6px 0; color: #333; font-size: 13px;';
    fileItem.textContent = `${index + 1}. ${fileName}`;
    mdFileListContainer.appendChild(fileItem);
  });

  mdFileList.style.display = 'block';

  // 출력 경로 설정
  const projectPath = await window.electronAPI.getProjectPath();
  mdOutputDirectory = projectPath + (projectPath.includes('\\') ? '\\' : '/') + 'converted';
  mdOutputPath.value = mdOutputDirectory;
  mdOutputSection.style.display = 'block';

  // 변환 버튼 활성화
  convertBtn.disabled = false;

  showMdStatus('info', `✓ ${mdFiles.length}개의 마크다운 파일이 선택되었습니다. 변환 형식을 선택하고 변환을 시작하세요.\n출력: ./converted 폴더`);
}

// 마크다운 변환 시작
convertBtn.addEventListener('click', async () => {
  if (selectedMdFiles.length === 0) {
    showMdStatus('error', '⚠️ 마크다운 파일을 선택해주세요.');
    return;
  }

  if (!mdOutputDirectory) {
    showMdStatus('error', '⚠️ 출력 경로를 선택해주세요.');
    return;
  }

  // 선택된 형식 확인
  const formatRadios = document.getElementsByName('mdFormat');
  let selectedFormat = 'txt';
  for (const radio of formatRadios) {
    if (radio.checked) {
      selectedFormat = radio.value;
      break;
    }
  }

  // UI 상태 변경
  convertBtn.disabled = true;
  mdProgressSection.style.display = 'block';
  mdStatusMessage.style.display = 'none';
  mdProgressInfo.textContent = `0 / ${selectedMdFiles.length} 완료`;

  try {
    showMdStatus('info', '⏳ 변환 중입니다. 잠시만 기다려주세요...');

    let results;

    if (selectedFormat === 'txt') {
      results = await window.electronAPI.convertMdToTxt({
        inputPaths: selectedMdFiles,
        outputPath: mdOutputDirectory
      });
    } else {
      results = await window.electronAPI.convertMdToPdf({
        inputPaths: selectedMdFiles,
        outputPath: mdOutputDirectory
      });
    }

    // 완료
    mdProgressSection.style.display = 'none';

    const successCount = results.filter(r => r.success).length;
    const failCount = results.filter(r => !r.success).length;

    let message = `✅ 변환이 완료되었습니다!\n성공: ${successCount}개`;

    if (failCount > 0) {
      message += ` | 실패: ${failCount}개\n\n실패한 파일:\n`;
      results.filter(r => !r.success).forEach(r => {
        message += `- ${r.fileName}: ${r.error}\n`;
      });
    }

    message += `\n출력 폴더: ${mdOutputDirectory}`;

    showMdStatus(failCount > 0 ? 'error' : 'success', message);

    // 출력 폴더 열기 버튼 추가
    const openFolderBtn = document.createElement('button');
    openFolderBtn.textContent = '📁 출력 폴더 열기';
    openFolderBtn.className = 'browse-btn';
    openFolderBtn.style.marginTop = '12px';
    openFolderBtn.onclick = () => {
      window.electronAPI.openFolder(mdOutputDirectory);
    };

    mdStatusMessage.appendChild(document.createElement('br'));
    mdStatusMessage.appendChild(openFolderBtn);

  } catch (error) {
    console.error(error);
    showMdStatus('error', `❌ 변환 실패: ${error.message}`);
    mdProgressSection.style.display = 'none';
  } finally {
    convertBtn.disabled = false;
  }
});

// ==================== XLSX 번역 기능 ====================

let selectedXlsxFile = null;
let xlsxOutputDirectory = null;

// XLSX DOM 요소
const xlsxTab = document.getElementById('xlsxTab');
const xlsxSection = document.getElementById('xlsxSection');
const xlsxDropZone = document.getElementById('xlsxDropZone');
const xlsxFileInfo = document.getElementById('xlsxFileInfo');
const xlsxFileName = document.getElementById('xlsxFileName');
const xlsxSheetSection = document.getElementById('xlsxSheetSection');
const sheetCountSelect = document.getElementById('sheetCountSelect');
const ollamaStatus = document.getElementById('ollamaStatus');
const ollamaStatusText = document.getElementById('ollamaStatusText');
const startOllamaBtn = document.getElementById('startOllamaBtn');
const xlsxOutputPath = document.getElementById('xlsxOutputPath');
const xlsxOutputSection = document.getElementById('xlsxOutputSection');
const translateBtn = document.getElementById('translateBtn');
const xlsxProgressSection = document.getElementById('xlsxProgressSection');
const xlsxProgressInfo = document.getElementById('xlsxProgressInfo');
const xlsxStatusMessage = document.getElementById('xlsxStatusMessage');

function showXlsxStatus(type, message) {
  xlsxStatusMessage.className = 'status-message ' + type;
  xlsxStatusMessage.innerHTML = message.replace(/\n/g, '<br>');
  xlsxStatusMessage.style.display = 'block';
}

// 탭 전환 업데이트
xlsxTab.addEventListener('click', () => {
  xlsxTab.classList.add('active');
  audioTab.classList.remove('active');
  pdfTab.classList.remove('active');
  markdownTab.classList.remove('active');
  xlsxSection.style.display = 'block';
  audioSection.style.display = 'none';
  pdfSection.style.display = 'none';
  markdownSection.style.display = 'none';

  // Ollama 상태 확인
  checkOllamaStatus();
});

// 기존 탭 전환에 xlsxTab 제거 추가
audioTab.addEventListener('click', () => {
  audioTab.classList.add('active');
  pdfTab.classList.remove('active');
  markdownTab.classList.remove('active');
  xlsxTab.classList.remove('active');
  audioSection.style.display = 'block';
  pdfSection.style.display = 'none';
  markdownSection.style.display = 'none';
  xlsxSection.style.display = 'none';
});

pdfTab.addEventListener('click', () => {
  pdfTab.classList.add('active');
  audioTab.classList.remove('active');
  markdownTab.classList.remove('active');
  xlsxTab.classList.remove('active');
  pdfSection.style.display = 'block';
  audioSection.style.display = 'none';
  markdownSection.style.display = 'none';
  xlsxSection.style.display = 'none';
});

markdownTab.addEventListener('click', () => {
  markdownTab.classList.add('active');
  audioTab.classList.remove('active');
  pdfTab.classList.remove('active');
  xlsxTab.classList.remove('active');
  markdownSection.style.display = 'block';
  audioSection.style.display = 'none';
  pdfSection.style.display = 'none';
  xlsxSection.style.display = 'none';
});

// Ollama 연결 상태 확인
async function checkOllamaStatus() {
  try {
    const result = await window.electronAPI.checkOllama();

    ollamaStatus.style.display = 'flex';

    if (result.connected) {
      ollamaStatusText.textContent = `연결됨 (모델: ${result.models.join(', ')})`;
      ollamaStatusText.style.color = '#1976D2';
      ollamaStatus.style.borderLeftColor = '#2196F3';
      ollamaStatus.style.background = '#e3f2fd';
      startOllamaBtn.style.display = 'none';
    } else {
      ollamaStatusText.textContent = `연결 안됨 (${result.error}) - 딕셔너리만 사용`;
      ollamaStatusText.style.color = '#F57C00';
      ollamaStatus.style.borderLeftColor = '#FF9800';
      ollamaStatus.style.background = '#fff3e0';
      startOllamaBtn.style.display = 'inline-block';
    }
  } catch (error) {
    ollamaStatus.style.display = 'flex';
    ollamaStatusText.textContent = `확인 실패: ${error.message}`;
    ollamaStatusText.style.color = '#D32F2F';
    ollamaStatus.style.borderLeftColor = '#F44336';
    ollamaStatus.style.background = '#ffebee';
    startOllamaBtn.style.display = 'inline-block';
  }
}

// XLSX 파일 선택 (클릭)
xlsxDropZone.addEventListener('click', async () => {
  const filePath = await window.electronAPI.selectFile('xlsx');

  if (filePath) {
    const fileName = filePath.split(/[\\/]/).pop();
    const file = { path: filePath, name: fileName };
    handleXlsxFileSelect(file);
  }
});

// XLSX 드래그 앤 드롭
xlsxDropZone.addEventListener('dragover', (e) => {
  e.preventDefault();
  xlsxDropZone.classList.add('drag-over');
});

xlsxDropZone.addEventListener('dragleave', () => {
  xlsxDropZone.classList.remove('drag-over');
});

xlsxDropZone.addEventListener('drop', (e) => {
  e.preventDefault();
  xlsxDropZone.classList.remove('drag-over');

  const files = e.dataTransfer.files;
  if (files.length > 0) {
    const file = files[0];

    try {
      const filePath = window.electronAPI.getPathForFile(file);
      const fileObj = { path: filePath, name: file.name };
      handleXlsxFileSelect(fileObj);
    } catch (err) {
      showXlsxStatus('error', '⚠️ 파일 경로를 가져올 수 없습니다. 드롭 영역을 클릭하여 파일을 선택해주세요.');
    }
  }
});

// XLSX 파일 선택 처리
async function handleXlsxFileSelect(file) {
  // XLSX 파일 검증
  const ext = file.name.split('.').pop().toLowerCase();

  if (ext !== 'xlsx' && ext !== 'xls') {
    showXlsxStatus('error', '⚠️ XLSX 또는 XLS 파일만 선택할 수 있습니다.');
    return;
  }

  let filePath = file.path;

  if (!filePath) {
    showXlsxStatus('error', '⚠️ 파일 경로를 가져올 수 없습니다. 드롭 영역을 클릭하여 파일을 선택해주세요.');
    return;
  }

  selectedXlsxFile = filePath;
  xlsxFileName.textContent = file.name;
  xlsxFileInfo.style.display = 'flex';

  // 시트 개수 선택 표시
  xlsxSheetSection.style.display = 'block';

  // 출력 경로 설정
  const projectPath = await window.electronAPI.getProjectPath();
  xlsxOutputDirectory = projectPath + (projectPath.includes('\\') ? '\\' : '/') + 'translated';
  xlsxOutputPath.value = xlsxOutputDirectory;
  xlsxOutputSection.style.display = 'block';

  // 번역 버튼 활성화
  translateBtn.disabled = false;

  showXlsxStatus('info', '✓ XLSX 파일이 선택되었습니다. 시트 개수를 선택하고 번역을 시작하세요.\n출력: ./translated 폴더');
}

// XLSX 번역 시작
translateBtn.addEventListener('click', async () => {
  if (!selectedXlsxFile) {
    showXlsxStatus('error', '⚠️ XLSX 파일을 선택해주세요.');
    return;
  }

  if (!xlsxOutputDirectory) {
    showXlsxStatus('error', '⚠️ 출력 경로를 선택해주세요.');
    return;
  }

  // UI 상태 변경
  translateBtn.disabled = true;
  xlsxProgressSection.style.display = 'block';
  xlsxStatusMessage.style.display = 'none';
  xlsxProgressInfo.textContent = '번역 초기화 중...';

  const sheetCount = sheetCountSelect.value;

  try {
    showXlsxStatus('info', '⏳ XLSX 번역 중입니다. 잠시만 기다려주세요...');

    // XLSX 번역 실행
    const result = await window.electronAPI.translateXlsx({
      inputPath: selectedXlsxFile,
      sheetCount: sheetCount,
      outputPath: xlsxOutputDirectory
    });

    // 완료
    xlsxProgressSection.style.display = 'none';

    showXlsxStatus('success',
      `✅ 번역이 완료되었습니다!\n` +
      `출력 파일: ${result.outputPath}`
    );

    // 출력 폴더 열기 버튼 추가
    const openFolderBtn = document.createElement('button');
    openFolderBtn.textContent = '📁 출력 폴더 열기';
    openFolderBtn.className = 'browse-btn';
    openFolderBtn.style.marginTop = '12px';
    openFolderBtn.onclick = () => {
      window.electronAPI.openFolder(result.outputPath);
    };

    xlsxStatusMessage.appendChild(document.createElement('br'));
    xlsxStatusMessage.appendChild(openFolderBtn);

  } catch (error) {
    console.error(error);
    showXlsxStatus('error', `❌ 번역 실패: ${error.message}`);
    xlsxProgressSection.style.display = 'none';
  } finally {
    translateBtn.disabled = false;
  }
});

// XLSX 번역 진행 상황 수신
window.electronAPI.onXlsxProgress((event, output) => {
  // 진행 상황 텍스트 업데이트
  xlsxProgressInfo.textContent = output.split('\n').slice(-5).join('\n'); // 최근 5줄만 표시
});

// Ollama 시작 버튼 핸들러
startOllamaBtn.addEventListener('click', async () => {
  startOllamaBtn.disabled = true;
  startOllamaBtn.textContent = 'Ollama 시작 중...';

  try {
    const result = await window.electronAPI.startOllama();

    if (result.success) {
      showXlsxStatus('success', '✅ Ollama가 시작되었습니다! AI 번역을 사용할 수 있습니다.');
      // 상태 다시 확인
      await checkOllamaStatus();
    } else {
      showXlsxStatus('error', `❌ Ollama 시작 실패: ${result.error}`);
      startOllamaBtn.disabled = false;
      startOllamaBtn.textContent = 'Ollama 시작';
    }
  } catch (error) {
    showXlsxStatus('error', `❌ Ollama 시작 중 오류: ${error.message}`);
    startOllamaBtn.disabled = false;
    startOllamaBtn.textContent = 'Ollama 시작';
  }
});
