"""실제 파일 없이 수집 규칙과 오판하기 쉬운 예외만 검증한다."""
import unittest

from jejunu import assignments, period
from kangwon import periods
from knu import location, rooms_at
from weekly import mark_shared, rows


class TimetableTests(unittest.TestCase):
    def test_partial_overlap(self):
        meetings = [('전주', '강의동', '101', '월', a, b, flag) for a, b, flag in [
            (540, 720, True), (600, 675, False), (660, 690, False), (720, 750, True)]]
        result = list(rows('jbnu', meetings))
        self.assertEqual(result[0]['slots'],
                         [[1, 540, 600, 'check'], [1, 600, 690], [1, 690, 750, 'check']])

    def test_same_course_with_several_rooms(self):
        meetings = [('관악', '86동', n, d, 540, 710, False)
                    for d, n in [('수', '206'), ('수', '207'), ('금', '206')]]
        self.assertEqual([m[-1] for m in mark_shared(meetings)], [True, True, False])

    def test_knu_location_before_department(self):
        self.assertEqual(location('상주캠퍼스 제8호관301', '대구캠퍼스'), ('상주', '제8호관301'))
        self.assertEqual(location('산격동 캠퍼스  KNU글로벌프라자301', '상주캠퍼스'),
                         ('대구', 'KNU글로벌프라자301'))
        self.assertEqual(location('칠곡 캠퍼스 의생명과학관101', '대구캠퍼스'),
                         ('칠곡', '의생명과학관101'))

    def test_jeju_blended_class(self):
        values = list(assignments('블렌디드강좌 [사범1호 1110] 화8B 목1.5S'))
        self.assertEqual(values, [('화', '8B', '사범1호 1110'), ('목', '1.5S', '사범1호 1110')])
        self.assertIsNone(period(values[1][1]))
        self.assertEqual(period('8B'), (990, 1065, False))
        self.assertEqual(period('10'), (1110, 1155, False))
        self.assertEqual(period('14'), (1310, 1355, False))

    def test_same_room_in_single_and_multiple_assignments(self):
        self.assertEqual(rooms_at('미래융합과학관B119'), ('미래융합과학관', ['B119']))
        self.assertEqual(rooms_at('미래융합과학관514,B119'), ('미래융합과학관', ['514', 'B119']))
        self.assertEqual(rooms_at('공대12호관114,508-1,114,508-1'), ('공대12호관', ['114', '508-1']))

    def test_kangwon_clock(self):
        self.assertEqual(list(periods('월A1,목A4 화,2,3')), [
            ('월', 540, 615, False), ('목', 810, 885, False),
            ('화', 600, 650, False), ('화', 660, 710, False)])


if __name__ == '__main__':
    unittest.main()
