"""Convert the JBNU public course-search exports to weekly half-hour slots."""
import re

from openpyxl import load_workbook

CATEGORIES = ['학부전공', '교양', '교직', '군사학', '일반선택', '대학원']
CAMPUS = re.compile(r'(전주|익산|고창|새만금|남원):')
PERIOD = re.compile(r'([월화수목금토일])\s*(\d{1,2})-([AB])')
ROOM = re.compile(r'(.+?)\s+([A-Z]*\d+(?:-\d+)?[A-Z]?)$')
EXCLUDED = {'변전실', '공과대학 부속공장', '야생동물생태체험관', '반도체물성 연구소',
            '학군단', '골프학습장', '체육관', '동물병원', '치과병원'}


def room_names(value):
    parts = CAMPUS.split(value)
    for campus, place in zip(parts[1::2], parts[2::2]):
        match = ROOM.fullmatch(place.split(':')[0].strip())
        if not match:
            continue
        building, number = match.groups()
        if building == '강의실(사회대)':
            building = '사회과학대학'
        if building in EXCLUDED or building.startswith(('강의실', '시명글로벌어학실')):
            continue
        building = re.sub(r'대학(?=\d호관|본관)', '대학 ', building)
        yield ('jbnu', campus, building, number)


def collect(path, schedule, confirmed=None):
    book = load_workbook(path, data_only=True, read_only=True)
    rows = book.active.values
    headers = next(rows)
    col = headers.index('강의실')
    if headers[col + 1] != '시간':
        raise ValueError('Unexpected JBNU column order')
    matched = multi = total = 0
    for row in rows:
        total += 1
        rooms = list(dict.fromkeys(room_names(row[col] or '')))
        certain = len(rooms) == 1 and (row[col] or '').count(':') == 1
        if path.stem == '대학원':
            # Graduate classes block time in shared rooms, not dedicated research spaces.
            rooms = [r for r in rooms if r in schedule]
        periods = PERIOD.findall(str(row[col + 1]))
        if not rooms or not periods:
            continue
        matched += 1
        multi += len(rooms) > 1
        # If there are multiple locations, conservatively block all listed rooms.
        for room in rooms:
            for day, hour, half in periods:
                minute = 480 + int(hour) * 60 + (30 if half == 'B' else 0)
                if minute >= 1440:
                    raise ValueError('Invalid period')
                entry = ('월화수목금토일'.index(day) + 1, minute)
                schedule[room].add(entry)
                if certain and confirmed is not None:
                    confirmed[room].add(entry)
    book.close()
    print(path.stem, 'total', total, 'matched', matched, 'multiple', multi)
    if not total or (not matched and path.stem != '군사학'):
        raise ValueError('No data in ' + path.name)
