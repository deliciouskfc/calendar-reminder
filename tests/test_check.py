"""微信提醒：课程窗口不变，并覆盖 schedule.json 里的日程。"""
import copy
import sys
from datetime import datetime
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import check

TZ = check.TZ
base = check.load_schedule()


def names_at(when, extra_events=None):
    sched = copy.deepcopy(base)
    sched["events"] = extra_events or []
    upcoming, _ = check.find_upcoming(sched, when)
    return [item["name"] for item, _reason in upcoming]


monday_1010 = datetime(2026, 11, 30, 10, 10, tzinfo=TZ)  # CSC 10:30 前 20 分钟
assert "CSC 1001-L02" in names_at(monday_1010)
assert "ECO 2011-L02" not in names_at(monday_1010)  # 13:30，超出 30 分钟

holiday = datetime(2026, 10, 1, 10, 0, tzinfo=TZ)  # 国庆，周一
assert names_at(holiday) == []

events = [
    {"title": "论文提纲", "date": "2026-11-30", "allDay": True, "type": "deadline", "notes": "带目录", "start": "00:00", "end": "23:59"},
    {"title": "组会", "date": "2026-11-30", "start": "10:00", "end": "11:00", "type": "event"},
]
eight_forty = datetime(2026, 11, 30, 8, 40, tzinfo=TZ)  # 09:00 全天锚点前 20 分钟
found = names_at(eight_forty, events)
assert "论文提纲" in found
assert "组会" not in found
assert "CSC 1001-L02" not in found

nine_forty = datetime(2026, 11, 30, 9, 40, tzinfo=TZ)  # 组会 10:00 前 20 分钟；全天已过点
found = names_at(nine_forty, events)
assert "组会" in found
assert "论文提纲" not in found

# 旧日程没有 allDay / notes，仍然能按 start 提醒
legacy = [{"title": "CSC考试", "date": "2026-12-21", "start": "09:00", "end": "11:00", "type": "exam"}]
exam_morning = datetime(2026, 12, 21, 8, 40, tzinfo=TZ)
assert "CSC考试" in names_at(exam_morning, legacy)

print("test_check.py ok")
