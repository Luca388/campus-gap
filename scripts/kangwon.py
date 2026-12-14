"""강원대 춘천·삼척(도계)·강릉·원주 학부 시간표."""
import re

from openpyxl import load_workbook

MEETING = re.compile(r'([월화수목금토일A0-9,\s]+)\(((?:[^()]|\([^()]*\))+)\)')


def periods(times):
    for day, group in re.findall(r'([월화수목금토일])([A0-9, ]+)', times):
        for token in re.findall(r'A?\d+', group):
            if token.startswith('A'):
                start = 540 + (int(token[1:]) - 1) * 90
                yield day, start, start + 75, token not in ('A1', 'A2', 'A3', 'A4', 'A5', 'A6')
            else:
                start = 480 + int(token) * 60
                yield day, start, start + 50, not 1 <= int(token) <= 14


def main_room(location):
    # 춘천 '미래관 303', 삼척 '강의동 강의실(101호)' 등.
    building, _, tail = location.strip().partition(' ')
    number = re.search(r'([A-Z]?\d+(?:-\d+)?[A-Z]?)호?\)?$', tail)
    if number:
        return building, number[1]


def collect(folder):
    for campus, name in [('춘천', 'kangwon-chuncheon'), ('삼척', 'kangwon-samcheok'),
                         (None, 'kangwon')]:
        book = load_workbook(folder / (name + '.xlsx'), read_only=True, data_only=True)
        try:
            rows = book.active.values
            if '2026학년도 2학기' not in str(next(rows)):
                raise ValueError(f'{name} 학기 확인 필요')
            header = next(row for row in rows if '강의실' in row)
            if header.index('강의실') != (14 if campus else 15):
                raise ValueError(f'{name} 강의실 열 확인 필요')
            for row in rows:
                if not row[14]:
                    continue
                if campus is None:
                    if not row[15] or row[-1] == 'Y':
                        continue
                    locations = row[15].split()
                    for place in locations:
                        if not re.fullmatch(r'[A-Z0-9]+-[A-Z0-9-]+', place):
                            continue
                        building, number = place.split('-', 1)
                        for day, start, end, check in periods(row[14]):
                            yield row[2], building, number, day, start, end, check or len(set(locations)) > 1
                else:
                    if campus == '춘천' and row[-1] == 'Y':
                        continue  # 폐강
                    site = '도계' if campus == '삼척' and row[-1] == 'Y' else campus
                    meetings = MEETING.findall(row[14])
                    for times, location in meetings:
                        room = main_room(location)
                        if room:
                            for day, start, end, check in periods(times):
                                yield site, *room, day, start, end, check
                    # 한 호실 뒤에 장소 없이 이어지는 교시(예: 화1(…524호),화,2,3).
                    if len(meetings) == 1 and room:
                        for day, start, end, _ in periods(MEETING.sub('', row[14])):
                            yield site, *room, day, start, end, True
        finally:
            book.close()
