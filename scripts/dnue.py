"""Only read the classroom subcolumn of each period in DNUE's workbook."""
from openpyxl import load_workbook

BUILDINGS = dict(교='상록교육관', 인='인문사회관', 미='상록미래관', 예='상록예술관', 특='특수통합교육관')


def collect(path, schedule):
    book = load_workbook(path, data_only=True)
    for day, name in enumerate('월화수목금', 1):
        sheet = book[name]
        for period in range(9):
            column = 6 + period * 4
            if sheet.cell(5, column).value != '강의실' or f'{period+9:02}:00' not in sheet.cell(4, column-2).value:
                raise ValueError('Unexpected DNUE column order')
            for row in range(6, sheet.max_row + 1):
                for place in str(sheet.cell(row, column).value or '').split():
                    if place.upper() == 'P2':
                        place = '미135'
                    if place[0] not in BUILDINGS or not place[1:].isdigit():
                        continue  # sports halls and unspecified spaces
                    room = ('dnue', '대구', BUILDINGS[place[0]], place[1:])
                    start = 540 + period * 60
                    schedule[room].update([(day, start), (day, start + 30)])
