"""제주대 수강편람의 주간 50분·75분 블록과 야간 45분 교시를 적용한다."""
import re

import xlrd

from weekly import mark_shared, numbered

BLOCK = {'1A': 540, '2B': 630, '4A': 720, '5B': 810, '7A': 900, '8B': 990}
PERIOD = re.compile(r'([월화수목금토일])(\d+(?:\.\d+)?S|\d+[AB]?)')
ASSIGNED = re.compile(PERIOD.pattern + r'\[([^\]]*)\]')


def period(code):
    if code in BLOCK:
        return BLOCK[code], BLOCK[code] + 75, False
    if code.endswith('S'):
        return None  # 블렌디드 강좌의 1.5S 등은 시각이 명시된 교시가 아니다.
    if int(code) >= 10:
        start = 1110 + (int(code) - 10) * 50
        return start, start + 45, False
    start = 480 + int(code) * 60
    return start, start + 50, code == '0'


def assignments(text):
    if ASSIGNED.search(text):
        yield from ASSIGNED.findall(text)
    else:
        match = re.search(r'\[([^\]]+)\]', text)
        if match:
            for day, code in PERIOD.findall(text[match.end():]):
                yield day, code, match[1]


def collect(folder):
    sheet = xlrd.open_workbook(folder / 'jeju.xls').sheet_by_name('전체')
    if '2026학년도 2학기' not in str(sheet.row_values(0)) or '강의실' not in sheet.cell_value(5, 13):
        raise ValueError('제주대 시간표 형식 확인 필요')
    for i in range(6, sheet.nrows):
        text = sheet.cell_value(i, 13)
        meetings = []
        for day, code, location in assignments(text):
            place = re.sub(r'(?:_?\([^()]*\))+$', '', location.strip())
            room = numbered(place)
            span = period(code)
            if not room or not span:
                continue
            start, end, check = span
            campus = '사라' if place.startswith('사라') else '아라'
            # 원격강좌의 기재 공간은 시험용일 수 있다(수강편람 24쪽).
            meetings.append((campus, *room, day, start, end, check or '원격' in text))
        yield from mark_shared(meetings)
