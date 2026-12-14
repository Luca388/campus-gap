"""이화여대 학부 시간표. 요일별 엑셀에서 해당 요일의 강의만 읽는다."""
import re

from openpyxl import load_workbook

from weekly import DAYS, numbered

CLASS = re.compile(r'([월화수목금토일]) +(\d+)(?:~(\d+))?(?:\(([^)]+)\))? *([^ /]*)')


def collect(folder):
    for day in DAYS:
        path = folder / f'ewha-{day}.xlsx'
        if not path.exists() and day == '일':
            continue  # 2026-2 공개 조회에서 일요일은 0건
        book = load_workbook(path, read_only=True, data_only=True)
        try:
            if book.active.cell(1, 11).value != '요일/교시/교실':
                raise ValueError('이화여대 강의시간표 열 확인 필요')
            for row in book.active.iter_rows(min_row=2, values_only=True):
                text = row[10] or ''
                if CLASS.sub('', text).strip(' /'):
                    raise ValueError(f'이화여대 {day}요일 교시 형식 확인 필요')
                for weekday, first, last, clock, location in CLASS.findall(text):
                    room = numbered(location.split('(')[0])
                    if not room or weekday != day:
                        continue
                    start = 480 + (int(first) - 1) * 90
                    end = 480 + (int(last or first) - 1) * 90 + 75
                    if clock:
                        a, b, c, d = map(int, re.findall(r'\d+', clock))
                        if start % 720 != a % 12 * 60 + b or end % 720 != c % 12 * 60 + d:
                            raise ValueError(f'이화여대 {day}요일 교시와 명시 시각 불일치')
                    yield '서울', *room, day, start, end, False
        finally:
            book.close()
