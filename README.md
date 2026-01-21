# FFmpeg 오디오 편집기

FFmpeg를 이용한 간단한 오디오 파일 구간 편집 GUI 프로그램입니다.

## 주요 기능

- 🎵 드래그 앤 드롭으로 오디오 파일 추가
- ⏱️ 시작/종료 시간 설정 (HH:MM:SS 형식)
- ✂️ 구간 편집 (무손실 복사)
- 📊 실시간 진행 상황 표시
- 📁 출력 폴더 자동 설정/변경

## 지원 형식

MP3, M4A, WAV, AAC, FLAC, OGG, WMA 등 FFmpeg가 지원하는 모든 오디오 형식

## 사전 요구사항

**FFmpeg가 시스템에 설치되어 있어야 합니다.**

### Windows FFmpeg 설치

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

1. **파일 추가**: 오디오 파일을 드래그하여 드롭 영역에 놓거나 클릭하여 선택
2. **시간 설정**:
   - 시작 시간: 편집을 시작할 시점 (예: 00:24:00)
   - 종료 시간: 편집을 끝낼 시점 (예: 01:28:30)
3. **출력 경로**: 기본값은 원본 파일과 같은 폴더, 변경 가능
4. **편집 시작**: 버튼 클릭하여 실행
5. **완료**: 편집된 파일은 `원본파일명_edited.확장자` 형식으로 저장

## 기술 스택

- **Electron**: 크로스 플랫폼 데스크톱 앱 프레임워크
- **FFmpeg**: 오디오/비디오 처리 엔진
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
