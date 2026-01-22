# 미디어 편집 도구

FFmpeg 기반 오디오 편집, Ghostscript 기반 PDF 압축, 마크다운 변환 기능을 제공하는 GUI 프로그램입니다.

## 주요 기능

### 🎵 오디오 편집
- 드래그 앤 드롭으로 오디오 파일 추가
- 시작/종료 시간 설정 (HH:MM:SS 형식)
- 구간 편집 (무손실 복사)
- 실시간 진행 상황 표시
- 출력: `./audited` 폴더

### 📄 PDF 압축
- 드래그 앤 드롭으로 PDF 파일 추가
- 4단계 압축 품질 선택 (72dpi ~ 고품질)
- Ghostscript 기반 무손실 압축
- 압축 전후 용량 비교
- 출력: `./compactpdf` 폴더

### 📝 마크다운 변환
- **다중 파일 선택 지원** (드래그 앤 드롭 가능)
- TXT 또는 PDF 형식으로 변환
- 일괄 변환 처리
- 변환 결과 요약 표시
- 출력: `./converted` 폴더

### 📊 XLSX 번역 (일본어 → 한국어)
- 드래그 앤 드롭으로 XLSX 파일 추가
- Ollama AI를 사용한 자동 번역
- translations.json 딕셔너리 기반 용어 관리
- 시트 개수 선택 가능 (1개 ~ 전체)
- 셀 스타일, 병합, 크기 등 완벽 복사
- 실시간 진행 상황 표시
- 출력: `./translated` 폴더

## 지원 형식

**오디오:** MP3, M4A, WAV, AAC, FLAC, OGG, WMA 등 FFmpeg가 지원하는 모든 형식
**문서:** PDF
**마크다운:** MD, Markdown
**스프레드시트:** XLSX, XLS

## 사전 요구사항

### FFmpeg (오디오 편집용)
**시스템에 FFmpeg가 설치되어 있어야 합니다.**

1. [FFmpeg 공식 사이트](https://ffmpeg.org/download.html)에서 다운로드
2. 또는 Chocolatey 사용:
   ```bash
   choco install ffmpeg
   ```
3. 또는 Scoop 사용:
   ```bash
   scoop install ffmpeg
   ```

설치 후 명령 프롬프트에서 `ffmpeg -version`으로 확인하세요.

### Ghostscript (PDF 압축용)
**시스템에 Ghostscript가 설치되어 있어야 합니다.**

1. [Ghostscript 공식 사이트](https://ghostscript.com/releases/gsdnld.html)에서 다운로드
2. `C:\gs\bin\gswin64c.exe` 경로에 설치 권장
3. 또는 Program Files에 설치 (자동 인식)

설치 후 경로 확인:
- `C:\gs\bin\gswin64c.exe`
- `C:\Program Files\gs\gs10.xx.x\bin\gswin64c.exe`

### Python & Markdown (마크다운 PDF 변환용)
**마크다운 → PDF 변환을 위해 필요합니다** (TXT 변환은 불필요)

1. Python 3.x 설치
2. markdown 패키지 설치:
   ```bash
   pip install markdown
   ```

### Ollama & openpyxl (XLSX 번역용)
**XLSX 일본어 → 한국어 번역을 위해 필요합니다**

1. [Ollama 공식 사이트](https://ollama.ai)에서 다운로드 및 설치
2. gemma3n:e4b 모델 설치:
   ```bash
   ollama pull gemma3n:e4b
   ```
3. openpyxl 패키지 설치:
   ```bash
   pip install openpyxl
   ```
4. 번역 스크립트 경로 확인:
   - `C:\Users\이상용\Documents\번역스크립트\copy_sheets.py`
   - `C:\Users\이상용\Documents\번역스크립트\translations.json`

**주의:** Ollama 없이도 translations.json 딕셔너리 기반 번역은 가능합니다.

## 설치 및 실행

### 개발 모드 실행

```bash
npm install
npm start
```

### 실행 파일 빌드 (예정)

```bash
npm install electron-builder --save-dev
npm run build
```

## 사용 방법

### 🎵 오디오 편집
1. "오디오 편집" 탭 선택
2. 오디오 파일을 드래그하여 드롭 영역에 놓거나 클릭하여 선택
3. 시간 설정:
   - 시작 시간: 편집을 시작할 시점 (예: 00:24:00)
   - 종료 시간: 편집을 끝낼 시점 (예: 01:28:30)
4. "편집 시작" 버튼 클릭
5. 완료: `./audited` 폴더에 `원본파일명_edited.확장자` 형식으로 저장

### 📄 PDF 압축
1. "PDF 압축" 탭 선택
2. PDF 파일을 드래그하여 드롭 영역에 놓거나 클릭하여 선택
3. 압축 품질 선택:
   - 최대 압축 (72dpi): 화면 보기용
   - 중간 압축 (150dpi): 일반 사용 (기본값)
   - 낮은 압축 (300dpi): 인쇄용
   - 최소 압축: 고품질 인쇄용
4. "압축 시작" 버튼 클릭
5. 완료: `./compactpdf` 폴더에 `원본파일명_compressed.pdf` 형식으로 저장

### 📝 마크다운 변환
1. "마크다운 변환" 탭 선택
2. **여러 개의 마크다운 파일**을 드래그하여 드롭 영역에 놓거나 클릭하여 선택
3. 변환 형식 선택:
   - TXT: 단순 텍스트 파일로 변환
   - PDF: 스타일이 적용된 PDF 문서로 변환
4. "변환 시작" 버튼 클릭
5. 완료: `./converted` 폴더에 선택한 형식으로 저장
6. 변환 결과 확인 (성공/실패 개수 표시)

### 📊 XLSX 번역
1. "XLSX 번역" 탭 선택
2. XLSX 파일을 드래그하여 드롭 영역에 놓거나 클릭하여 선택
3. Ollama 연결 상태 확인 (자동 표시)
4. 번역할 시트 개수 선택:
   - 전체 시트 (기본값)
   - 1개, 2개, 3개, 5개 시트
5. "번역 시작" 버튼 클릭
6. 진행 상황 실시간 표시
7. 완료: `./translated` 폴더에 `원본파일명_번역.xlsx` 형식으로 저장
8. 번역 결과는 `translations.json`에 자동 저장되어 재사용됨

**번역 동작 방식:**
- 1단계: translations.json 딕셔너리에서 전체 문장 검색
- 2단계: 없으면 Ollama AI로 번역 (용어 힌트 제공)
- 3단계: 일본어가 남아있으면 딕셔너리로 단어 단위 치환
- 4단계: 번역 결과를 딕셔너리에 자동 저장

## 기술 스택

- **Electron**: 크로스 플랫폼 데스크톱 앱 프레임워크
- **FFmpeg**: 오디오/비디오 처리 엔진
- **Ghostscript**: PDF 압축 엔진
- **Python + Markdown**: 마크다운 변환 엔진
- **HTML/CSS/JavaScript**: UI 구현

## 프로젝트 구조

```
ffmpeg-audio-editor/
├── main.js              # Electron 메인 프로세스
├── preload.js           # IPC 브리지
├── index.html           # UI 구조
├── styles.css           # 스타일시트
├── renderer.js          # UI 로직
├── package.json         # 프로젝트 설정
└── README.md            # 문서
```

## 라이선스

ISC
