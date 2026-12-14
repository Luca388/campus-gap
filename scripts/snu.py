"""서울대 강좌검색 엑셀. 시간과 강의실은 같은 순서로 '/'를 기준으로 나뉜다."""
import re

import xlrd

from weekly import mark_shared, minutes


def collect(folder):
    sheet = xlrd.open_workbook(folder / 'snu.xls').sheet_by_index(0)
    if ('2026학년도' not in sheet.cell_value(1, 0) or '학기 : 2학기' not in sheet.cell_value(1, 0)
            or sheet.cell_value(2, 12) != '수업교시' or sheet.cell_value(2, 23) != '개설상태'
            or '#연건, *평창' not in sheet.cell_value(2, 14)):
        raise ValueError('서울대 학기 또는 강좌검색 양식 확인 필요')
    for i in range(3, sheet.nrows):
        times = sheet.cell_value(i, 12).split('/')
        rooms = sheet.cell_value(i, 14).split('/')
        status = sheet.cell_value(i, 23)
        if status not in ('설강', '폐강대상') or len(times) != len(rooms):
            raise ValueError(f'서울대 {i+1}행 시간·장소 대응 확인 필요')
        meetings = []
        for time, place in zip(times, rooms):
            place = place.replace('(무선랜제공)', '').strip()
            if not place:
                continue
            campus = {'#': '연건', '*': '평창'}.get(place[0], '관악')
            # 43-1동과 302동 309-1호를 구분한다. 평창의 본동·부속동 표기는 유지한다.
            code = place.lstrip('#*')
            if campus == '평창' or re.match(r'^\d+-[12]-', code):
                building, _, number = code.rpartition('-')
            else:
                building, _, number = code.partition('-')
            day, start, end = re.fullmatch(r'(.)\((\d+:\d+)~(\d+:\d+)\)', time).groups()
            meetings.append((campus, building + '동', number, day, minutes(start), minutes(end),
                             status != '설강'))
        yield from mark_shared(meetings)
