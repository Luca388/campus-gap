"""Helpers for room intervals, in minutes from midnight (Korea time)."""
import re
from collections import defaultdict

DAYS = '월화수목금토일'


def minutes(clock):
    hour, minute = map(int, clock.split(':'))
    if not 0 <= minute < 60:
        raise ValueError(clock)
    return 60 * hour + minute


def numbered(text):
    """Split a short building code from a room number. Skip unnumbered venues."""
    match = re.fullmatch(r'(.+?)(\d+(?:-[A-Z0-9]+)*[A-Za-z]?)호?', text.strip())
    if match and not match[1].isdigit():
        return match[1].strip(), match[2]
    return None


def mark_shared(meetings):
    """한 강좌에서 같은 시각에 다른 호실이 함께 적힌 경우 배정을 단정하지 않는다."""
    locations = defaultdict(set)
    for campus, building, number, day, start, _, _ in meetings:
        locations[day, start].add((campus, building, number))
    for campus, building, number, day, start, end, check in meetings:
        yield (campus, building, number, day, start, end,
               check or len(locations[day, start]) > 1)


def rows(school, meetings):
    """Merge overlapping intervals. A confirmed booking overrides a possible one."""
    grouped = defaultdict(lambda: defaultdict(set))
    for campus, building, number, day, start, end, possible in meetings:
        if not (building and number and 480 <= start < end <= 1440):
            raise ValueError((school, campus, building, number, day, start, end))
        grouped[campus, building, number][DAYS.index(day) + 1].add((start, end, possible))
    for (campus, building, number), week in sorted(grouped.items()):
        slots = []
        for day, intervals in sorted(week.items()):
            boundaries = sorted({x for start, end, _ in intervals for x in (start, end)})
            for left, right in zip(boundaries, boundaries[1:]):
                kinds = [possible for a, b, possible in intervals if a <= left < b]
                if not kinds:
                    continue
                extra = ['check'] if all(kinds) else []
                if slots and slots[-1][0] == day and slots[-1][2] == left and slots[-1][3:] == extra:
                    slots[-1][2] = right
                else:
                    slots.append([day, left, right, *extra])
        yield dict(school=school, campus=campus, building=building, number=number, slots=slots)
