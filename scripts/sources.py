"""공개 공지의 고정 첨부 파일과 강좌검색 화면의 공개 엑셀을 준비한다."""
import hashlib
import subprocess
from pathlib import Path
from urllib.parse import quote

KNU = 'https://on.knu.ac.kr/board/fileMngr?cmd=down&boardId=stu_812&bltnNo=11784076323640'
KW = 'https://www.kangwon.ac.kr/ko/cmmn/download.do?dn='
FILES = {
    'dnue.xlsx': (
        'https://dnue.ac.kr/kor/ajx_json/UploadMgr/downloadRun.do?qcode=Qm9hcmQsMjMzNjgsWQ==',
        'f5824a4e149e7152692b0583845f3ba8199401615a6d0ebeae1787e030f479dd'),
    'knu-major.xlsx': (KNU + '&fileSeq=1&subId=sub06',
                       '89dc46d21185471d6d72f7b689655dccd12bad5ff58fc40cacca54a329bb7a5f'),
    'knu-general.xlsx': (KNU + '&fileSeq=2&subId=sub06',
                         '2e06c38ec6a69e3b74b1304166f4437844cf6d1daf163f0d15d91b0837d03b9f'),
    'knu-grad.xlsx': (KNU + '&fileSeq=3&subId=sub06',
                      '0dc64be7400ca8fc2c637a6e51d79991498b325eef380ee9abe66f6bfa36338c'),
    'kangwon-chuncheon.xlsx': (
        KW + "20260910052233837.xlsx&path=/bbs/37&fn=2026학년도 2학기 학부 수업 시간표 확정('26.9. 10.)공지.xlsx",
        '5672a631e20c606bf8f5c39a7301d212c9ce7e1c349ec6af708ff05fc0ad9569'),
    'kangwon-samcheok.xlsx': (
        KW + '20260831102805637.xlsx&path=/bbs/37&fn=2026학년도 2학기 수업시간표(삼척_20260831)_3차수정.xlsx',
        '8ba7f5387da0fd5ff6dfb91a3dff0f2757b784eb70a6dffd516fc3a57b9b3959'),
    'kangwon.xlsx': (
        KW + '20260806024340347.xlsx&path=/bbs/37&fn=2026학년도 2학기 학부 수업 시간표 확정(20260806수정).xlsx',
        '60f1da03db039d6aa1075946c222b54b811d0d864a352e584b663a1ea9cb0eec'),
    'jeju.xls': (
        'https://cms.jejunu.ac.kr/ara/noticesurvey/outEvent.htm?act=download&category=321&seq=278363&no=1',
        'dc834748864ed8300110a81da8dd5fdf3f4407e687af84a6ccb251bf465bdb42'),
}


def prepare(folder):
    folder.mkdir(parents=True, exist_ok=True)
    for name, (url, expected) in FILES.items():
        path = folder / name
        if not path.exists():
            subprocess.run(['curl', '-fsSL', '--max-time', '90', quote(url, safe='/:?=&'),
                            '-o', path], check=True)
        if hashlib.sha256(path.read_bytes()).hexdigest() != expected:
            raise ValueError(f'{name} 원본 변경. 학기와 양식을 검토하세요.')
    exports = ['snu.xls', 'pnu.xlsx', *[f'ewha-{day}.xlsx' for day in '월화수목금토']]
    if any(not (folder / name).exists() for name in exports):
        subprocess.run(['node', Path(__file__).with_name('exports.js'), folder], check=True)
    if hashlib.sha256((folder / 'pnu.xlsx').read_bytes()).hexdigest() != (
            '28c563338239fa584802cb3fa158066b8529ed1166381b25bca7e7fd67f2b365'):
        raise ValueError('부산대 일람표가 변경됐습니다. 시점과 양식을 확인하세요.')
