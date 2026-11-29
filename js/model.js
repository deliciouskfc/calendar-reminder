/* ================================================================
   课表数据模型（纯函数，无 DOM）
   存储位置：localStorage calendar_events_v5
            Supabase public.timetables.data  jsonb
   形状：{ events: Event[], courses: Course[], savedAt?: number }

   Event  { id, title, date:'YYYY-MM-DD', start:'HH:MM', end:'HH:MM',
            type:'event'|'exam'|'deadline', location?, remind?, url?,
            notes?, allDay? }
   Course { id, name, weekday:1..7, start, end, location?, type?,
            instructor?, crn?, url?, notes? }

   兼容：旧数据没有 notes / allDay。读取时缺省为「无备注 / 非全天」，
   不要在载入时把缺省字段写回去，否则会无故改写云端整包 JSON。
   全天事项落库为 start=00:00、end=23:59 且 allDay=true，
   这样仍满足旧版本「结束时间晚于开始时间」的校验。
================================================================ */
(function (root) {
  'use strict';

  function isRecord(x) {
    return !!x && typeof x === 'object' && !Array.isArray(x);
  }

  /** 原样接纳已存储的课表。不补字段、不改引用上的键。 */
  function adoptTimetable(data) {
    const src = isRecord(data) ? data : {};
    return {
      events: Array.isArray(src.events) ? src.events.filter(isRecord) : [],
      courses: Array.isArray(src.courses) ? src.courses.filter(isRecord) : []
    };
  }

  function presentEvent(raw) {
    const e = isRecord(raw) ? raw : {};
    const type = e.type === 'exam' || e.type === 'deadline' ? e.type : 'event';
    const allDay = e.allDay === true;
    return {
      id: e.id,
      title: e.title || '',
      date: e.date || '',
      start: e.start || (allDay ? '00:00' : ''),
      end: e.end || (allDay ? '23:59' : ''),
      type: type,
      allDay: allDay,
      location: e.location || '',
      remind: Number(e.remind) || 0,
      url: e.url || '',
      notes: typeof e.notes === 'string' ? e.notes : ''
    };
  }

  function presentCourse(raw) {
    const c = isRecord(raw) ? raw : {};
    return {
      id: c.id,
      name: c.name || '',
      weekday: c.weekday,
      start: c.start || '',
      end: c.end || '',
      location: c.location || '',
      type: c.type || 'Lecture',
      instructor: c.instructor || '',
      crn: c.crn || '',
      url: c.url || '',
      notes: typeof c.notes === 'string' ? c.notes : ''
    };
  }

  function typeLabel(type) {
    if (type === 'exam') return '考试';
    if (type === 'deadline') return '截止';
    if (type === 'course') return '课程';
    return '事项';
  }

  function timeLabel(view) {
    if (!view) return '';
    if (view.allDay) return '全天';
    if (view.type === 'deadline' && view.start && view.start === view.end) return view.start + ' 截止';
    if (view.start && view.end) return view.start + ' – ' + view.end;
    return view.start || '';
  }

  function compareEvents(a, b) {
    const aa = a && a.allDay ? 0 : 1;
    const bb = b && b.allDay ? 0 : 1;
    if (aa !== bb) return aa - bb;
    return String((a && a.start) || '').localeCompare(String((b && b.start) || ''));
  }

  /** 提醒锚点。全天按当天 09:00，便于「提前一天」这类选项。 */
  function reminderDate(view) {
    if (!view || !view.date) return null;
    const time = view.allDay ? '09:00' : (view.start || '09:00');
    if (!/^\d{2}:\d{2}$/.test(time)) return null;
    const d = new Date(view.date + 'T' + time + ':00');
    return isNaN(d.getTime()) ? null : d;
  }

  function buildEventRecord(input) {
    const src = input || {};
    const title = String(src.title || '').trim();
    const type = src.type === 'exam' || src.type === 'deadline' ? src.type : 'event';
    const allDay = src.allDay === true;
    const date = String(src.date || '');
    let start = String(src.start || '');
    let end = String(src.end || '');
    if (!title) return { ok: false, error: '请填写标题' };
    if (!date) return { ok: false, error: '请选择日期' };
    if (allDay) {
      start = '00:00';
      end = '23:59';
    } else if (!start) {
      return { ok: false, error: '请填写开始时间' };
    } else if (type === 'deadline') {
      if (!end) end = start;
      if (end < start) return { ok: false, error: '结束时间不能早于开始时间' };
    } else {
      if (!end) return { ok: false, error: '请填写结束时间' };
      if (end <= start) return { ok: false, error: '结束时间必须晚于开始时间' };
    }
    return {
      ok: true,
      record: {
        title: title,
        date: date,
        start: start,
        end: end,
        type: type,
        allDay: allDay,
        location: String(src.location || '').trim(),
        remind: Number(src.remind) || 0,
        url: String(src.url || '').trim(),
        notes: String(src.notes || '').trim()
      }
    };
  }

  function buildCoursePatch(input) {
    const src = input || {};
    const name = String(src.name || '').trim();
    const start = String(src.start || '');
    const end = String(src.end || '');
    if (!name) return { ok: false, error: '请填写标题' };
    if (!start || !end) return { ok: false, error: '请填写时间' };
    if (end <= start) return { ok: false, error: '结束时间必须晚于开始时间' };
    return {
      ok: true,
      patch: {
        name: name,
        weekday: src.weekday,
        start: start,
        end: end,
        location: String(src.location || '').trim(),
        url: String(src.url || '').trim(),
        notes: String(src.notes || '').trim()
      }
    };
  }

  const api = {
    adoptTimetable: adoptTimetable,
    presentEvent: presentEvent,
    presentCourse: presentCourse,
    typeLabel: typeLabel,
    timeLabel: timeLabel,
    compareEvents: compareEvents,
    reminderDate: reminderDate,
    buildEventRecord: buildEventRecord,
    buildCoursePatch: buildCoursePatch
  };

  root.CalendarModel = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
