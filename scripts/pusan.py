"""부산대 개설강좌 일람표. 13:30(75)는 13:30부터 75분간의 수업이다."""
import re

from openpyxl import load_workbook

from weekly import mark_shared, minutes

CLASS = re.compile(
    r'([월화수목금토일]) (\d+:\d+)(?:\((\d+)\)|-(\d+:\d+)) '
    r'(밀양|양산)?([A-Z0-9]+)-([A-Za-z0-9()\-]+)'
)


def collect(folder):
    book = load_workbook(folder / 'pnu.xlsx', read_only=True, data_only=True)
    try:
        sheet = book.active
        if sheet.cell(6, 13).value != '시간표' or '2026' not in str(sheet.cell(2, 1).value):
            raise ValueError('부산대 개설강좌 일람표 확인 필요')
        for row in sheet.iter_rows(min_row=7, values_only=True):
            meetings = []
            for item in (row[12] or '').split(', '):
                if not item or '외부' in item or '사이버수업' in item:
                    continue
                day, start, length, finish, campus, building, number = CLASS.fullmatch(item).groups()
                start = minutes(start)
                end = minutes(finish) if finish else start + int(length)
                meetings.append((campus or '부산', building + '동', number, day, start, end, False))
            yield from mark_shared(meetings)
    finally:
        book.close()
