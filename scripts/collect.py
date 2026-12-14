"""Rebuild the public, anonymous 2026-2 weekly classroom snapshot."""
import hashlib
import json
import subprocess
import sys
from collections import Counter, defaultdict
from pathlib import Path
from tempfile import TemporaryDirectory

import jbnu
import dnue

DNUE_URL = 'https://dnue.ac.kr/kor/ajx_json/UploadMgr/downloadRun.do?qcode=Qm9hcmQsMjMzNjgsWQ=='
DNUE_SHA = 'f5824a4e149e7152692b0583845f3ba8199401615a6d0ebeae1787e030f479dd'


def intervals(slots):
    merged = []
    for day, start in sorted(slots):
        if merged and merged[-1][0] == day and merged[-1][2] == start:
            merged[-1][2] += 30
        else:
            merged.append([day, start, start + 30])
    return merged


def build(folder):
    schedule = defaultdict(set)
    if not all((folder / (name + '.xlsx')).exists() for name in jbnu.CATEGORIES):
        subprocess.run(['node', Path(__file__).with_name('download.js'), folder, *jbnu.CATEGORIES], check=True)
    for name in jbnu.CATEGORIES:
        jbnu.collect(folder / (name + '.xlsx'), schedule)
    path = folder / 'dnue.xlsx'
    if not path.exists():
        subprocess.run(['curl', '-fsSL', '--max-time', '90', DNUE_URL, '-o', path], check=True)
    if hashlib.sha256(path.read_bytes()).hexdigest() != DNUE_SHA:
        raise ValueError('DNUE source changed, check workbook format')
    dnue.collect(path, schedule)
    rows = [dict(school=s, campus=c, building=b, number=n, slots=intervals(slots))
            for (s, c, b, n), slots in sorted(schedule.items())]
    counts = Counter(r['campus'] for r in rows)
    print(counts, sum(len(row['slots']) for row in rows), 'intervals')
    if counts['전주'] < 300 or counts['대구'] < 70:
        raise ValueError('Empty or incomplete timetable')
    dest = Path(__file__).resolve().parents[1] / 'data' / 'rooms.json'
    temp = dest.with_suffix('.tmp')
    temp.write_text('[\n' + ',\n'.join(json.dumps(r, ensure_ascii=False) for r in rows) + '\n]\n', encoding='utf8')
    temp.replace(dest)


if __name__ == '__main__':
    with TemporaryDirectory() as temp:
        build(Path(sys.argv[1]) if len(sys.argv) > 1 else Path(temp))
