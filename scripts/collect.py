"""Rebuild the public, anonymous 2026-2 weekly classroom snapshot."""
import json
import subprocess
import sys
from collections import Counter, defaultdict
from pathlib import Path
from tempfile import TemporaryDirectory

import dnue
import ewha
import jbnu
import jejunu
import kangwon
import knu
import pusan
import snu
import sources
import weekly

ROOT = Path(__file__).resolve().parents[1]
COLLECTORS = {'snu': snu, 'pnu': pusan, 'knu': knu, 'kangwon': kangwon,
              'jejunu': jejunu, 'ewha': ewha}


def original_schools(folder):
    schedule = defaultdict(set)
    confirmed = defaultdict(set)
    if not all((folder / (name + '.xlsx')).exists() for name in jbnu.CATEGORIES):
        subprocess.run(['node', Path(__file__).with_name('download.js'), folder, *jbnu.CATEGORIES], check=True)
    for name in jbnu.CATEGORIES:
        jbnu.collect(folder / (name + '.xlsx'), schedule, confirmed)
    dnue.collect(folder / 'dnue.xlsx', schedule)
    for school in ('dnue', 'jbnu'):
        meetings = ((c, b, n, weekly.DAYS[day - 1], start, start + 30,
                     school == 'jbnu' and (day, start) not in confirmed[s, c, b, n])
                    for (s, c, b, n), slots in schedule.items() if s == school
                    for day, start in slots)
        yield from weekly.rows(school, meetings)


def build(folder):
    sources.prepare(folder)
    rows = list(original_schools(folder))
    for school, module in COLLECTORS.items():
        rows.extend(weekly.rows(school, module.collect(folder)))
    counts = Counter((r['school'], r['campus']) for r in rows)
    print(counts, sum(len(row['slots']) for row in rows), 'intervals')
    registry = json.loads((ROOT / 'shared/schools.json').read_text(encoding='utf8'))
    expected = {(k, c) for k, item in registry.items() for c in item['campuses']}
    if set(counts) != expected:
        raise ValueError(f'학교·캠퍼스 불일치: {expected ^ set(counts)}')
    codes = set()
    for row in rows:
        code = (row['school'], row['campus'], ''.join((row['building'] + row['number']).split()))
        if code in codes:
            raise ValueError(f'같은 강의실의 건물명과 호실 구분을 확인하세요: {code}')
        codes.add(code)
    dest = ROOT / 'data' / 'rooms.json'
    if dest.exists():
        before = Counter((r['school'], r['campus']) for r in json.loads(dest.read_text(encoding='utf8')))
        if any(counts[key] < size * .8 for key, size in before.items()):
            raise ValueError('강의실 수가 20% 이상 감소한 캠퍼스가 있습니다.')
    temp = dest.with_suffix('.tmp')
    temp.write_text('[\n' + ',\n'.join(json.dumps(r, ensure_ascii=False) for r in rows) + '\n]\n', encoding='utf8')
    temp.replace(dest)


if __name__ == '__main__':
    with TemporaryDirectory() as temp:
        build(Path(sys.argv[1]) if len(sys.argv) > 1 else Path(temp))
