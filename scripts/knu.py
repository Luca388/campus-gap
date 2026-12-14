"""경북대 전공·교양·대학원 시간표. A/B 교시를 각각 30분으로 변환한다."""
import re

from openpyxl import load_workbook

from weekly import numbered

SITES = {'산격동 캠퍼스': '대구', '상주캠퍼스': '상주', '동인동 캠퍼스': '동인동',
         '칠곡 캠퍼스': '칠곡'}


def location(place, campus):
    # 개설 캠퍼스와 다른 곳에서 수업하는 경우 실제 강의실 표기를 우선한다.
    for prefix, site in SITES.items():
        if place.startswith(prefix + ' '):
            return site, place[len(prefix):].strip()
    return campus.removesuffix('캠퍼스'), place


def rooms_at(building):
    """'건물B119'와 '건물514,B119'에서 B119를 같은 호실로 읽는다."""
    first, *others = building.split(',')
    room = numbered(first)
    if not room:
        return None, []
    name, number = room
    if name.endswith('B'):
        name, number = name[:-1], 'B' + number
    return name, list(dict.fromkeys([number, *(code.strip() for code in others)]))


def collect(folder):
    for kind in ('major', 'general', 'grad'):
        book = load_workbook(folder / f'knu-{kind}.xlsx', read_only=True, data_only=True)
        try:
            rows = book.active.values
            if not any(row[8:10] == ('시간', '강의실') for row in rows):
                raise ValueError(f'경북대 {kind} 시간표 열 확인 필요')
            for row in rows:
                times, place, campus = row[8:11]
                if not times or not place:
                    continue
                site, building = location(place, campus)
                name, numbers = rooms_at(building)
                if not numbers:
                    continue
                for line in times.splitlines():
                    day, periods = line.split()
                    for period in periods.split(','):
                        if period == '0' and periods.startswith('0,0A,0B'):
                            continue  # 07:30~08:00은 조회 범위 밖이다.
                        hour, half = re.fullmatch(r'(\d+)([AB])', period).groups()
                        start = (8 + int(hour)) * 60 + (30 if half == 'B' else 0)
                        for number in numbers:
                            yield site, name, number, day, start, start + 30, len(numbers) > 1
        finally:
            book.close()
