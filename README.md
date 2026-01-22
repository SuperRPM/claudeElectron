# 미디어 편집 도구

FFmpeg 기반 오디오 편집과 Ghostscript 기반 PDF 압축 기능을 제공하는 GUI 프로그램입니다.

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

## 지원 형식

**오디오:** MP3, M4A, WAV, AAC, FLAC, OGG, WMA 등 FFmpeg가 지원하는 모든 형식
**문서:** PDF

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

## 기술 스택

- **Electron**: 크로스 플랫폼 데스크톱 앱 프레임워크
- **FFmpeg**: 오디오/비디오 처리 엔진
- **Ghostscript**: PDF 처리 엔진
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
