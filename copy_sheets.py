import openpyxl
from openpyxl import load_workbook
from openpyxl.styles import Font, Fill, Border, Alignment, PatternFill, Protection
from copy import copy
import os
import sys
import io
import json
import requests
import re
import time
import subprocess

# Windows 콘솔 UTF-8 설정
if sys.platform == 'win32':
    sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')
    sys.stderr = io.TextIOWrapper(sys.stderr.buffer, encoding='utf-8')

def contains_japanese(text):
    """텍스트에 일본어(히라가나, 가타카나, 한자)가 포함되어 있는지 확인"""
    if not isinstance(text, str):
        return False

    # 히라가나: \u3040-\u309F
    # 가타카나: \u30A0-\u30FF
    # 한자(CJK): \u4E00-\u9FFF
    japanese_pattern = re.compile(r'[\u3040-\u309F\u30A0-\u30FF\u4E00-\u9FFF]')
    return bool(japanese_pattern.search(text))

def clean_ollama_response(text):
    """Ollama 응답에서 불필요한 프롬프트 부분 제거"""
    # 제거할 패턴들
    patterns = [
        r'^한국어 번역:\s*',
        r'^번역:\s*',
        r'^Translation:\s*',
        r'^Korean:\s*',
        r'^\s*[\-\*]\s*',  # 리스트 마커
    ]

    result = text
    for pattern in patterns:
        result = re.sub(pattern, '', result, flags=re.IGNORECASE | re.MULTILINE)

    return result.strip()

def check_ollama_connection(ollama_url='http://localhost:11434'):
    """Ollama 서버 연결 상태 확인"""
    try:
        response = requests.get(f'{ollama_url}/api/tags', timeout=5)
        if response.status_code == 200:
            models = response.json().get('models', [])
            model_names = [m.get('name', '') for m in models]
            return True, model_names
        else:
            return False, f"서버 응답 오류 (status: {response.status_code})"
    except requests.exceptions.ConnectionError:
        return False, "연결 실패"
    except requests.exceptions.Timeout:
        return False, "응답 시간 초과"
    except Exception as e:
        return False, f"연결 확인 중 오류: {e}"

def start_ollama_server():
    """Ollama 서버를 백그라운드에서 시작"""
    try:
        print("🚀 Ollama 서버 시작 중...")

        if sys.platform == 'win32':
            # Windows: CREATE_NEW_PROCESS_GROUP으로 백그라운드 실행
            process = subprocess.Popen(
                ['ollama', 'serve'],
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
                creationflags=subprocess.CREATE_NEW_PROCESS_GROUP | subprocess.DETACHED_PROCESS
            )
        else:
            # Linux/Mac: nohup으로 백그라운드 실행
            process = subprocess.Popen(
                ['ollama', 'serve'],
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
                start_new_session=True
            )

        # 서버가 시작될 때까지 대기 (최대 30초)
        print("   서버 시작 대기 중", end="")
        for i in range(30):
            time.sleep(1)
            print(".", end="", flush=True)

            connected, info = check_ollama_connection()
            if connected:
                print(f"\n✅ Ollama 서버가 성공적으로 시작되었습니다!")
                return True, info

        print(f"\n❌ Ollama 서버 시작 시간 초과 (30초)")
        return False, "서버 시작 시간 초과"

    except FileNotFoundError:
        print(f"\n❌ Ollama가 설치되어 있지 않습니다.")
        print("   https://ollama.ai 에서 Ollama를 설치해주세요.")
        return False, "Ollama 미설치"
    except Exception as e:
        print(f"\n❌ Ollama 서버 시작 실패: {e}")
        return False, str(e)

def translate_with_ollama(text, translation_dict=None, model='gemma3n:e4b', ollama_url='http://localhost:11434'):
    """Ollama API를 사용하여 일본어를 한국어로 번역 (용어 힌트 제공)

    Returns:
        tuple: (번역된 텍스트, 성공 여부)
    """
    cell_start_time = time.time()

    try:
        # 텍스트에 포함된 용어만 필터링
        relevant_terms = {}
        if translation_dict:
            for jp, ko in translation_dict.items():
                if jp in text:
                    relevant_terms[jp] = ko

        # 용어 가이드 생성
        term_guide = ""
        if relevant_terms:
            term_guide = "\n중요 용어 번역 가이드 (반드시 이렇게 번역):\n"
            for jp, ko in list(relevant_terms.items())[:20]:  # 최대 20개만
                term_guide += f"- {jp} → {ko}\n"
            term_guide += "\n위 용어들은 문맥에 맞게 활용하되, 반드시 지정된 한국어로 번역해주세요.\n"

        prompt = f"""다음 일본어 텍스트를 한국어로 번역해주세요.
요약하지 말고, 원본의 형식과 내용을 정확히 유지하면서 번역만 해주세요.
줄바꿈, 공백, 특수문자 등 모든 형식을 그대로 유지해주세요.
{term_guide}
일본어 텍스트:
{text}"""

        print(f"  🤖 Ollama 번역 요청 중... (길이: {len(text)}자, 용어 힌트: {len(relevant_terms)}개)")

        response = requests.post(
            f'{ollama_url}/api/generate',
            json={
                'model': model,
                'prompt': prompt,
                'stream': False
            },
            timeout=300  # 5분으로 증가
        )

        if response.status_code == 200:
            result = response.json()
            translated = result.get('response', '').strip()

            # 응답 후처리
            translated = clean_ollama_response(translated)

            # 번역 소요 시간 출력
            elapsed = int(time.time() - cell_start_time)
            print(f"  ✅ Ollama 번역 완료 (소요: {elapsed}초): '{text[:30]}...' → '{translated[:30]}...'")
            return translated, True
        else:
            print(f"  ❌ Ollama API 오류 (status {response.status_code})")
            print(f"     응답: {response.text[:200]}")
            return text, False

    except requests.exceptions.ConnectionError as e:
        print(f"  ❌ Ollama 서버 연결 실패: {e}")
        return text, False
    except requests.exceptions.Timeout as e:
        print(f"  ❌ Ollama 타임아웃 (5분 초과): {e}")
        return text, False
    except Exception as e:
        print(f"  ❌ Ollama 번역 오류: {type(e).__name__} - {e}")
        return text, False

def load_translation_dict(json_file='translations.json'):
    """JSON 파일에서 번역 딕셔너리를 로드"""
    try:
        # 스크립트가 있는 디렉토리 기준으로 JSON 파일 경로 설정
        script_dir = os.path.dirname(os.path.abspath(__file__))
        json_path = os.path.join(script_dir, json_file)

        if not os.path.exists(json_path):
            print(f"⚠️  번역 파일을 찾을 수 없습니다: {json_path}")
            print("기본 빈 딕셔너리로 진행합니다.")
            return {}

        with open(json_path, 'r', encoding='utf-8') as f:
            translation_dict = json.load(f)
            print(f"✅ 번역 데이터 로드 완료: {len(translation_dict)}개 항목")
            return translation_dict

    except json.JSONDecodeError as e:
        print(f"❌ JSON 파일 파싱 오류: {e}")
        print("기본 빈 딕셔너리로 진행합니다.")
        return {}
    except Exception as e:
        print(f"❌ 번역 파일 로드 중 오류 발생: {e}")
        print("기본 빈 딕셔너리로 진행합니다.")
        return {}

def save_translation_dict(translation_dict, json_file='translations.json'):
    """번역 딕셔너리를 JSON 파일로 저장"""
    try:
        script_dir = os.path.dirname(os.path.abspath(__file__))
        json_path = os.path.join(script_dir, json_file)

        with open(json_path, 'w', encoding='utf-8') as f:
            json.dump(translation_dict, f, ensure_ascii=False, indent=2)

        print(f"💾 번역 데이터 저장 완료: {len(translation_dict)}개 항목")
        return True

    except Exception as e:
        print(f"❌ 번역 파일 저장 중 오류 발생: {e}")
        return False

def replace_words_from_dict(text, translation_dict):
    """텍스트에서 딕셔너리의 단어들을 치환"""
    result = text
    replaced_count = 0

    # 긴 단어부터 치환 (짧은 단어가 긴 단어를 덮어쓰지 않도록)
    sorted_items = sorted(translation_dict.items(), key=lambda x: len(x[0]), reverse=True)

    for jp, ko in sorted_items:
        if jp in result:
            result = result.replace(jp, ko)
            replaced_count += 1

    return result, replaced_count

def translate_text(text, translation_dict, show_log=False):
    """셀 단위로 전체 번역 (딕셔너리 우선, 필요시 Ollama 사용 후 자동 저장)

    Returns:
        tuple: (번역된 텍스트, Ollama 사용 여부, Ollama 성공 여부)
               - Ollama를 사용하지 않은 경우: (text, False, None)
               - Ollama 성공: (translated, True, True)
               - Ollama 실패: (text, True, False)
    """
    if not isinstance(text, str):
        return text, False, None

    # 빈 문자열이거나 일본어가 없으면 그대로 반환
    if not text.strip() or not contains_japanese(text):
        return text, False, None

    ollama_used = False
    ollama_success = None

    # 1단계: translation_dict에서 셀 전체 내용으로 검색
    if text in translation_dict:
        translated = translation_dict[text]
        if show_log:
            print(f"  📖 딕셔너리 번역: '{text[:30]}...' → '{translated[:30]}...'")
    else:
        # 2단계: 딕셔너리에 없으면 Ollama로 번역 (용어 힌트 제공)
        ollama_used = True
        translated, ollama_success = translate_with_ollama(text, translation_dict)

        if not ollama_success:
            print(f"  ⚠️  Ollama 번역 실패! 단어 치환으로 시도: '{text[:50]}...'")
            # Ollama 실패 시에도 translated에 원본을 할당하여 단어 치환 시도
            translated = text

    # 3단계: 어떤 경로든 번역 후 일본어가 남아있으면 항상 단어 단위로 치환
    if contains_japanese(translated):
        before_replace = translated
        translated, replaced_count = replace_words_from_dict(translated, translation_dict)

        if replaced_count > 0:
            print(f"  📝 추가 단어 치환: {replaced_count}개 단어 치환됨")
            if show_log:
                print(f"     치환 전: '{before_replace[:50]}...'")
                print(f"     치환 후: '{translated[:50]}...'")

    # 4단계: 번역 결과를 딕셔너리에 추가/업데이트 (나중에 저장됨)
    if translated != text:  # 번역이 실제로 이루어진 경우만
        # 기존 번역이 개선되었다면 업데이트
        if text in translation_dict and translation_dict[text] != translated:
            print(f"  🔄 번역 개선: 딕셔너리 업데이트됨")
        translation_dict[text] = translated
        if show_log:
            print(f"  ➕ 번역 저장: '{text[:30]}...' → '{translated[:30]}...'")

    return translated, ollama_used, ollama_success

def check_remaining_japanese(worksheet, sheet_name):
    """워크시트에서 일본어가 남아있는 셀 확인"""
    cells_with_japanese = []

    for row in worksheet.iter_rows(values_only=False):
        for cell in row:
            if cell.value and isinstance(cell.value, str):
                if contains_japanese(cell.value):
                    cells_with_japanese.append({
                        'cell': cell.coordinate,
                        'value': cell.value[:100] + ('...' if len(cell.value) > 100 else ''),
                        'length': len(cell.value)
                    })

    if cells_with_japanese:
        print(f"\n  ⚠️  시트 '{sheet_name}'에 일본어가 남아있는 셀: {len(cells_with_japanese)}개")
        for item in cells_with_japanese[:10]:  # 최대 10개만 표시
            print(f"     - {item['cell']}: {item['value']} (길이: {item['length']}자)")
        if len(cells_with_japanese) > 10:
            print(f"     ... 외 {len(cells_with_japanese) - 10}개")

    return cells_with_japanese

def copy_cell_style(source_cell, target_cell):
    """셀의 모든 스타일과 서식을 복사"""
    if source_cell.has_style:
        # Font 복사
        if source_cell.font:
            target_cell.font = copy(source_cell.font)
        
        # Fill (배경색) 복사
        if source_cell.fill:
            target_cell.fill = copy(source_cell.fill)
        
        # Border (테두리) 복사
        if source_cell.border:
            target_cell.border = copy(source_cell.border)
        
        # Alignment (정렬) 복사
        if source_cell.alignment:
            target_cell.alignment = copy(source_cell.alignment)
        
        # Number format 복사
        if source_cell.number_format:
            target_cell.number_format = source_cell.number_format
        
        # Protection 복사
        if source_cell.protection:
            target_cell.protection = copy(source_cell.protection)
        
        # Hyperlink 복사
        if source_cell.hyperlink:
            target_cell.hyperlink = source_cell.hyperlink
            target_cell.style = "Hyperlink"

def get_input_file():
    """파일명 입력 및 검증 (확장자 자동 처리)"""
    # 명령행 인자 확인
    if len(sys.argv) > 1:
        input_file = sys.argv[1]

        # 확장자가 없으면 자동으로 찾기
        if not (input_file.endswith('.xlsx') or input_file.endswith('.xls')):
            # .xlsx 먼저 시도
            if os.path.exists(input_file + '.xlsx'):
                input_file = input_file + '.xlsx'
            # .xls 시도
            elif os.path.exists(input_file + '.xls'):
                input_file = input_file + '.xls'
            else:
                print(f"❌ 파일을 찾을 수 없습니다: {input_file}.xlsx 또는 {input_file}.xls")
                sys.exit(1)
        else:
            # 확장자가 있는 경우 파일 존재 확인
            if not os.path.exists(input_file):
                print(f"❌ 파일을 찾을 수 없습니다: {input_file}")
                sys.exit(1)

        print(f"입력 파일: {input_file}")
        return input_file

    # 대화형 입력
    while True:
        print("번역할 엑셀 파일명을 입력하세요 (확장자 생략 가능):")
        input_file = input().strip()

        if not input_file:
            print("❌ 파일명을 입력해주세요.\n")
            continue

        # 확장자가 없으면 자동으로 찾기
        if not (input_file.endswith('.xlsx') or input_file.endswith('.xls')):
            # .xlsx 먼저 시도
            if os.path.exists(input_file + '.xlsx'):
                input_file = input_file + '.xlsx'
                print(f"→ 파일 찾음: {input_file}")
                return input_file
            # .xls 시도
            elif os.path.exists(input_file + '.xls'):
                input_file = input_file + '.xls'
                print(f"→ 파일 찾음: {input_file}")
                return input_file
            else:
                print(f"❌ 파일을 찾을 수 없습니다: {input_file}.xlsx 또는 {input_file}.xls\n")
                continue
        else:
            # 확장자가 있는 경우
            if not os.path.exists(input_file):
                print(f"❌ 파일을 찾을 수 없습니다: {input_file}\n")
                continue
            return input_file

def get_sheet_count(wb):
    """복사할 시트 개수 입력"""
    total_sheets = len(wb.sheetnames)
    print(f"\n전체 시트 개수: {total_sheets}")
    print(f"시트 목록: {wb.sheetnames}")

    # 명령행 인자 확인 (두 번째 인자)
    if len(sys.argv) > 2:
        try:
            count = int(sys.argv[2])
            if 1 <= count <= total_sheets:
                print(f"복사할 시트 개수: {count}")
                return count
            else:
                print(f"❌ 1부터 {total_sheets} 사이의 숫자를 입력하세요.")
                sys.exit(1)
        except ValueError:
            print("❌ 올바른 숫자를 입력하세요.")
            sys.exit(1)

    # 명령행 인자가 없으면 전체 시트 복사
    if len(sys.argv) > 1:
        print(f"복사할 시트 개수: 전체 ({total_sheets}개)")
        return total_sheets

    # 대화형 입력
    while True:
        print(f"\n복사할 시트 개수를 입력하세요 (1-{total_sheets}, Enter=전체):")
        user_input = input().strip()

        if not user_input:
            return total_sheets

        try:
            count = int(user_input)
            if 1 <= count <= total_sheets:
                return count
            else:
                print(f"❌ 1부터 {total_sheets} 사이의 숫자를 입력하세요.")
        except ValueError:
            print("❌ 올바른 숫자를 입력하세요.")

def main():
    """메인 실행 함수"""
    # 시작 시간 기록
    start_time = time.time()

    # Ollama 통계 추적
    ollama_stats = {
        'used': 0,      # Ollama 호출 횟수
        'success': 0,   # 성공 횟수
        'failed': 0     # 실패 횟수
    }

    try:
        print("=" * 60)
        print("📋 Excel 파일 일본어 → 한글 번역 도구")
        print("=" * 60)

        # Ollama 연결 상태 확인
        print("\n🔌 Ollama 서버 연결 확인 중...")
        ollama_connected, ollama_info = check_ollama_connection()

        if ollama_connected:
            print(f"✅ Ollama 서버 연결 성공!")
            print(f"   사용 가능한 모델: {', '.join(ollama_info) if ollama_info else '(모델 목록 없음)'}")
        else:
            print(f"⚠️  Ollama 서버가 실행 중이지 않습니다. ({ollama_info})")

            # 자동으로 서버 시작 시도
            ollama_connected, ollama_info = start_ollama_server()

            if ollama_connected:
                print(f"   사용 가능한 모델: {', '.join(ollama_info) if ollama_info else '(모델 목록 없음)'}")
            else:
                print(f"\n{'❌' * 20}")
                print(f"❌ Ollama 서버를 시작할 수 없습니다: {ollama_info}")
                print(f"{'❌' * 20}")
                print("\n⚠️  Ollama 없이 진행하면 딕셔너리에 없는 텍스트는 번역되지 않습니다.")
                print("계속 진행하시겠습니까? (y/n):")
                if input().strip().lower() != 'y':
                    print("작업이 취소되었습니다.")
                    return
                print("\n⚠️  Ollama 없이 진행합니다. 딕셔너리 기반 번역만 수행됩니다.\n")

        # 번역 딕셔너리 로드
        translation_dict = load_translation_dict()

        # 파일 입력 및 검증
        input_file = get_input_file()

        # 출력 파일명 생성
        base_name = os.path.splitext(input_file)[0]
        output_file = f"{base_name}_번역.xlsx"

        # 출력 파일이 이미 존재하는 경우 확인
        if os.path.exists(output_file):
            print(f"\n⚠️  '{output_file}' 파일이 이미 존재합니다.")
            print("덮어쓰시겠습니까? (y/n):")
            if input().strip().lower() != 'y':
                print("작업이 취소되었습니다.")
                return

        # 원본 파일 로드
        print(f"\n📂 파일 로딩 중: {input_file}")
        wb = load_workbook(input_file)

        # 복사할 시트 개수 결정
        sheet_count = get_sheet_count(wb)

        # 새 워크북 생성
        new_wb = openpyxl.Workbook()
        new_wb.remove(new_wb.active)  # 기본 시트 제거

        # 지정된 개수의 시트 복제
        print(f"\n🔄 {sheet_count}개 시트 복사 시작...\n")

        # 전체 셀 개수 계산 (진행률 표시용)
        total_cells = 0
        for sheet_name in wb.sheetnames[:sheet_count]:
            source_sheet = wb[sheet_name]
            total_cells += source_sheet.max_row * source_sheet.max_column

        print(f"📊 전체 셀 개수: {total_cells:,}개\n")

        all_remaining_japanese = {}  # 시트별 일본어 잔존 셀 저장
        processed_cells = 0  # 처리된 셀 개수

        try:
            for idx, sheet_name in enumerate(wb.sheetnames[:sheet_count], 1):
                source_sheet = wb[sheet_name]

                # 시트 이름 번역
                translated_sheet_name, used, success = translate_text(sheet_name, translation_dict, show_log=False)
                if used:
                    ollama_stats['used'] += 1
                    if success:
                        ollama_stats['success'] += 1
                    else:
                        ollama_stats['failed'] += 1

                new_sheet = new_wb.create_sheet(title=translated_sheet_name)

                print(f"[시트 {idx}/{sheet_count}] '{sheet_name}' → '{translated_sheet_name}' 복사 중...")

                # 모든 셀 데이터 및 스타일 복사
                for row in source_sheet.iter_rows(values_only=False):
                    for cell in row:
                        new_cell = new_sheet[cell.coordinate]

                        # 셀 값을 번역하여 저장
                        original_value = cell.value
                        if original_value and isinstance(original_value, str) and contains_japanese(original_value):
                            # 일본어가 있는 경우에만 진행률 표시
                            processed_cells += 1
                            print(f"  [{processed_cells}번째 일본어 셀] {cell.coordinate}", end=" ")

                        translated_value, used, success = translate_text(original_value, translation_dict, show_log=False)
                        if used:
                            ollama_stats['used'] += 1
                            if success:
                                ollama_stats['success'] += 1
                            else:
                                ollama_stats['failed'] += 1

                        new_cell.value = translated_value

                        # 스타일 복사
                        copy_cell_style(cell, new_cell)

                # 열 너비 복사
                for col_letter in source_sheet.column_dimensions:
                    if source_sheet.column_dimensions[col_letter].width:
                        new_sheet.column_dimensions[col_letter].width = source_sheet.column_dimensions[col_letter].width

                # 행 높이 복사
                for row_num in source_sheet.row_dimensions:
                    if source_sheet.row_dimensions[row_num].height:
                        new_sheet.row_dimensions[row_num].height = source_sheet.row_dimensions[row_num].height

                # 병합된 셀 복사
                for merged_range in source_sheet.merged_cells.ranges:
                    new_sheet.merge_cells(str(merged_range))

                print(f"\n  ✅ '{translated_sheet_name}' 완료")

                # 일본어 잔존 확인
                remaining = check_remaining_japanese(new_sheet, translated_sheet_name)
                if remaining:
                    all_remaining_japanese[translated_sheet_name] = remaining

        except KeyboardInterrupt:
            print("\n\n" + "⚠️ " * 20)
            print("🛑 사용자에 의해 작업이 중단되었습니다 (Ctrl+C)")
            print("💾 지금까지 번역된 내용을 저장합니다...\n")

            # 중단 시점까지 저장
            # (이미 new_wb에 시트가 추가되어 있으므로 저장만 하면 됨)

        # 새 파일 저장
        print(f"\n💾 파일 저장 중: {output_file}")
        new_wb.save(output_file)

        # 번역 딕셔너리 저장
        print(f"\n💾 번역 딕셔너리 저장 중...")
        save_translation_dict(translation_dict)

        print("\n" + "=" * 60)
        print("✨ 번역 완료!")
        print(f"📁 출력 파일: {output_file}")
        print(f"📊 복제된 시트 수: {len(new_wb.worksheets)}개")
        print(f"📋 번역된 시트 목록: {[new_wb.worksheets[i].title for i in range(len(new_wb.worksheets))]}")
        print(f"🔤 처리된 일본어 셀: {processed_cells}개")

        # Ollama 사용 통계 보고
        print("\n" + "-" * 40)
        print("🤖 Ollama 번역 통계:")
        print(f"   - 총 호출 횟수: {ollama_stats['used']}회")
        print(f"   - 성공: {ollama_stats['success']}회")
        print(f"   - 실패: {ollama_stats['failed']}회")

        if ollama_stats['failed'] > 0:
            print(f"\n{'⚠️ ' * 10}")
            print(f"⚠️  Ollama 번역 실패가 {ollama_stats['failed']}건 발생했습니다!")
            print(f"   실패한 텍스트는 원본이 유지되었으며, translations.json에 저장되지 않았습니다.")
            print(f"   Ollama 서버 상태를 확인하고 다시 실행해주세요.")
        elif ollama_stats['used'] == 0:
            print(f"\n📖 모든 텍스트가 딕셔너리에서 번역되었습니다. (Ollama 미사용)")
        else:
            print(f"\n✅ 모든 Ollama 번역이 성공적으로 완료되었습니다!")

        print("-" * 40)

        # 일본어 잔존 최종 보고
        if all_remaining_japanese:
            total_remaining = sum(len(cells) for cells in all_remaining_japanese.values())
            print("\n" + "⚠️ " * 20)
            print(f"❌ 번역되지 않은 일본어가 {total_remaining}개 셀에 남아있습니다!")
            print("=" * 60)

            for sheet_name, cells in all_remaining_japanese.items():
                print(f"\n📋 시트 '{sheet_name}': {len(cells)}개 셀")
                for item in cells:  # 각 시트당 최대 5개만 표시
                    print(f"   - {item['cell']}")

            print("=" * 60)
        else:
            print("\n✅ 모든 셀이 성공적으로 번역되었습니다!")

        # 소요 시간 계산 및 출력
        elapsed_time = time.time() - start_time
        minutes = int(elapsed_time // 60)
        seconds = int(elapsed_time % 60)
        print(f"\n⏱️  총 소요 시간: {minutes}분 {seconds}초")

        print("=" * 60)

    except FileNotFoundError as e:
        print(f"\n❌ 파일 오류: {e}")
        sys.exit(1)
    except openpyxl.utils.exceptions.InvalidFileException:
        print(f"\n❌ 올바른 Excel 파일 형식이 아닙니다.")
        sys.exit(1)
    except PermissionError:
        print(f"\n❌ 파일 접근 권한이 없습니다. 파일이 열려있는지 확인하세요.")
        sys.exit(1)
    except Exception as e:
        print(f"\n❌ 예상치 못한 오류가 발생했습니다: {e}")
        import traceback
        traceback.print_exc()
        sys.exit(1)

if __name__ == "__main__":
    main()
