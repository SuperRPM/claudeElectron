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

    // Electron에서는 드롭된 파일의 path 속성 사용 가능
    if (file.path) {
      const fileObj = { path: file.path, name: file.name };
      handleFileSelect(fileObj);
    } else {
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
  audioSection.style.display = 'block';
  pdfSection.style.display = 'none';
});

pdfTab.addEventListener('click', () => {
  pdfTab.classList.add('active');
  audioTab.classList.remove('active');
  pdfSection.style.display = 'block';
  audioSection.style.display = 'none';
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

    if (file.path) {
      const fileObj = { path: file.path, name: file.name };
      handlePdfFileSelect(fileObj);
    } else {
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
