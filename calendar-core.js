function dkToDate(dk) { return new Date(dk + 'T00:00:00'); }

// 判断某天是否在某个范围
function inRange(dk, start, end) { return dk >= start && dk <= end; }

// 获取日期完整信息
function getDateInfo(d) {
  const dk = dateKey(d);
  const info = { semester: null, week: null, holiday: null, makeup: null, exam: false, independent: false };

  // 学期 & 周次
  for (const s of SEMESTERS) {
    if (dk >= s.start && dk <= s.end) {
      info.semester = s.name;
      if (s.type === 'independent') {
        info.independent = true;
      } else {
        // 计算第几周（以周一为周首）
        const startDate = dkToDate(s.start);
        // 如果学期开始不是周一，回溯到该周的周一
        const startDay = startDate.getDay();
        const diffToMon = startDay === 0 ? -6 : 1 - startDay;
        const week1Monday = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate() + diffToMon);
        const dMonday = new Date(d.getFullYear(), d.getMonth(), d.getDate() - (d.getDay() === 0 ? 6 : d.getDay() - 1));
        const weeksDiff = Math.round((dMonday - week1Monday) / (7 * 86400000));
        info.week = weeksDiff + 1;
      }
      break;
    }
  }

  // 考试期
  for (const ep of EXAM_PERIODS) {
    if (dk >= ep.start && dk <= ep.end) {
      info.exam = true;
      if (!info.semester) info.semester = ep.name;
      break;
    }
  }

  // 节假日
  for (const h of HOLIDAYS) {
    if (dk >= h.start && dk <= h.end) { info.holiday = h.name; break; }
  }

  // 补课
  for (const m of MAKEUP_DAYS) {
    if (dk === m.date) { info.makeup = m; break; }
  }

  return info;
}

// 判断某天是否有课（非假期、非考试期、非独立探索期）
function hasSchool(d) {
  const info = getDateInfo(d);
  if (info.holiday) return false;
  if (info.exam) return false;
  if (info.independent) return false;
  return true;
}

function pad(n) { return String(n).padStart(2, '0'); }
function dateKey(d) { return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`; }
function uuid() { return Date.now().toString(36) + Math.random().toString(36).slice(2,7); }
function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}
function timeToMinutes(t) { const [h,m] = t.split(':').map(Number); return h*60 + m; }
function formatRemind(min) {
  if (min < 60) return `${min}分钟`;
  if (min < 1440) return `${min/60}小时`;
  return `${min/1440}天`;
}

function coursesForDate(date, info, courses) {
  if (!info.makeup && (info.holiday || info.exam || info.independent)) return [];
  const weekday = (info.makeup?.weekdayAs ?? date.getDay()) % 7;
  return courses.filter(course => course.weekday % 7 === weekday);
}

function agendaForDate(date, info, courses, events) {
  const classes = coursesForDate(date, info, courses);
  const key = dateKey(date);
  const entries = classes.map(course => {
    const record = Model.presentCourse(course);
    return { kind: 'course', title: record.name, record };
  });
  for (const event of events) {
    if (event.date !== key) continue;
    const record = Model.presentEvent(event);
    entries.push({ kind: record.type, title: record.title, record });
  }
  return entries.sort((a, b) => Model.compareEvents(a.record, b.record));
}

// Intervals are half-open. Back-to-back classes leave neither a gap nor a clash.
function analyzeAgenda(entries, windowStart = 480, windowEnd = 1320) {
  const conflicts = new Set();
  const gaps = [];
  let cursor = windowStart;
  let active = [];
  for (const entry of entries) {
    // 全天标记不提供忙碌时段，单点截止也没有持续时长。
    if (entry.record.allDay) continue;
    const start = timeToMinutes(entry.record.start);
    const end = timeToMinutes(entry.record.end);
    if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) continue;
    active = active.filter(other => other.end > start);
    for (const other of active) {
      conflicts.add(other.entry);
      conflicts.add(entry);
    }
    active.push({ entry, end });
    const gapEnd = Math.min(start, windowEnd);
    if (gapEnd - cursor >= 30) gaps.push([cursor, gapEnd]);
    cursor = Math.max(cursor, end);
  }
  if (windowEnd - cursor >= 30) gaps.push([cursor, windowEnd]);
  return { conflicts, gaps };
}
