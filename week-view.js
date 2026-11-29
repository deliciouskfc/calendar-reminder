// 从 08:00 到 22:00，每 30 分钟一行
const TT_START_MIN = 8 * 60;   // 480
const TT_END_MIN = 22 * 60;    // 1320
const TT_SLOT_MIN = 30;
const TT_ROW_COUNT = (TT_END_MIN - TT_START_MIN) / TT_SLOT_MIN; // 28
const TT_ROW_H = 28; // px per half-hour row

function getWeekDates(offset, anchor) {
  const now = anchor || new Date();
  const day = now.getDay();
  const diffToMon = day === 0 ? -6 : 1 - day;
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() + diffToMon + offset*7);
  const dates = [];
  for (let i = 0; i < 7; i++) {
    dates.push(new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i));
  }
  return dates;
}

function renderSchedule() {
  const anchor = selectedDate || new Date();
  const dates = getWeekDates(scheduleWeekOffset, anchor);
  const weekdays = ['一','二','三','四','五','六','日'];
  const today = new Date();
  const todayKey = dateKey(today);

  const first = dates[0], last = dates[6];
  document.getElementById('weekLabel').textContent =
    `${first.getMonth()+1}/${first.getDate()} - ${last.getMonth()+1}/${last.getDate()}`;

  const grid = document.getElementById('ttGrid');
  grid.innerHTML = '';

  let alldayMax = 0;
  dates.forEach(d => {
    const dk = dateKey(d);
    if (dk < todayKey) return;
    const n = events.filter(e => e.allDay && e.date === dk).length;
    if (n > alldayMax) alldayMax = n;
  });
  const HEADER_H = 46 + alldayMax * 18;
  const ROW_H = TT_ROW_H; // 28px
  const TIME_COL_W = 70;
  const TOTAL_H = HEADER_H + TT_ROW_COUNT * ROW_H;

  // 行高
  grid.style.gridTemplateRows = `${HEADER_H}px repeat(${TT_ROW_COUNT}, ${ROW_H}px)`;
  grid.style.gridTemplateColumns = `${TIME_COL_W}px repeat(7, 1fr)`;
  grid.style.height = TOTAL_H + 'px';

  // === 背景斑马纹层（按日期列标记节假日底色）===
  const bg = document.createElement('div');
  bg.className = 'tt-bg';
  bg.innerHTML = '';
  // dates 是周一到周日，对应列 0-6
  for (let col = 0; col < 7; col++) {
    const dk = dateKey(dates[col]);
    const info = getDateInfo(dates[col]);
    let colClass = '';
    if (info.holiday) colClass = 'bg-holiday';
    else if (info.exam) colClass = 'bg-exam';
    else if (info.independent) colClass = 'bg-independent';
    if (info.makeup) colClass += ' bg-makeup';

    for (let row = 0; row < TT_ROW_COUNT; row++) {
      const cell = document.createElement('div');
      if (colClass) cell.className = colClass.trim();
      bg.appendChild(cell);
    }
  }
  bg.style.top = HEADER_H + 'px';
  grid.appendChild(bg);

  // === 表头（grid 定位，行号是整数没问题）===
  const timeHeader = document.createElement('div');
  timeHeader.className = 'tt-header';
  timeHeader.style.gridRow = '1';
  timeHeader.style.height = HEADER_H + 'px';
  timeHeader.style.gridColumn = '1';
  timeHeader.textContent = '时间';
  grid.appendChild(timeHeader);

  const headerCols = []; // 记录每列在 grid 中的索引（1-based）
  for (let i = 0; i < 7; i++) {
    const d = dates[i];
    const dk = dateKey(d);
    const isWeekend = i >= 5;
    const isToday = dk === todayKey;
    const info = getDateInfo(d);
    let extraCls = '';
    if (info.holiday) extraCls = 'holiday-col';
    else if (info.exam) extraCls = 'exam-col';
    else if (info.independent) extraCls = 'independent-col';
    if (info.makeup) extraCls += ' makeup-col';

    const h = document.createElement('div');
    h.className = `tt-header ${isWeekend ? 'weekend' : ''} ${isToday ? 'today-col' : ''} ${extraCls}`;
    h.style.gridRow = '1';
    h.style.height = HEADER_H + 'px';
    h.style.gridColumn = i + 2;
    let subLabel = `${d.getMonth()+1}/${d.getDate()}`;
    if (info.week) subLabel += ` · ${info.week}周`;
    if (info.holiday) subLabel += ` · ${info.holiday}`;
    if (info.makeup) subLabel += ' · 补课';
    const chips = events
      .filter(e => e.allDay && e.date === dk && dk >= todayKey)
      .sort(Model.compareEvents)
      .map(e => `<div class="tt-allday ${Model.presentEvent(e).type}">${escapeHtml(e.title || '')}</div>`)
      .join('');
    h.innerHTML = `周${weekdays[i]}<div class="tt-header-date">${escapeHtml(subLabel)}</div>${chips}`;
    grid.appendChild(h);
    headerCols.push(h);
  }

  // === 时间标签列（grid 定位，行号整数）===
  for (let row = 0; row < TT_ROW_COUNT; row++) {
    const mins = TT_START_MIN + row * TT_SLOT_MIN;
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    if (m === 0) {
      const tl = document.createElement('div');
      tl.className = 'tt-time-label';
      tl.style.gridRow = row + 2;
      tl.style.gridColumn = '1';
      tl.textContent = `${pad(h)}:00`;
      grid.appendChild(tl);
    }
  }

  // === 课程 & 事件块（绝对定位，精确到像素）===
  // 先强制布局以获取列宽
  void grid.offsetWidth;

  // 用 header 的 bounding rect 计算每列的像素位置
  const gridRect = grid.getBoundingClientRect();
  const colRects = headerCols.map(h => {
    const r = h.getBoundingClientRect();
    return { left: r.left - gridRect.left, right: r.right - gridRect.left, width: r.width };
  });

  // 记录布局信息（拖拽换位用）
  ttLayout = { grid, colRects, headerTop: HEADER_H, rowH: ROW_H, slotMin: TT_SLOT_MIN, startMin: TT_START_MIN, endMin: TT_END_MIN, rowCount: TT_ROW_COUNT };

  function positionBlock(wk /* 0=日..6=六 */, startMin, endMin) {
    // colRects 按 周一..周日 排列（headerCols[0]=周一），需把 JS weekday(0=日) 转成列索引
    const colIndex = wk === 0 ? 6 : wk - 1;
    const col = colRects[colIndex];
    if (!col) return null;
    const top = HEADER_H + (startMin - TT_START_MIN) / TT_SLOT_MIN * ROW_H;
    const height = (endMin - startMin) / TT_SLOT_MIN * ROW_H;
    return { top, left: col.left + 2, width: col.width - 4, height: height - 2 };
  }

  // 辅助：渲染课程块到指定列
  function renderCourseBlock(course, colIndex /* 0=周一..6=周日 */) {
    const startMin = timeToMinutes(course.start);
    const endMin = timeToMinutes(course.end);
    if (startMin < TT_START_MIN || endMin > TT_END_MIN) return;

    const wkForPos = colIndex === 6 ? 0 : colIndex + 1;
    const pos = positionBlock(wkForPos, startMin, endMin);
    if (!pos || pos.height < 10) return;

    const block = document.createElement('div');
    block.className = 'tt-course' + (course.url ? ' has-url' : '');
    block.style.top = pos.top + 'px';
    block.style.left = pos.left + 'px';
    block.style.width = pos.width + 'px';
    block.style.height = pos.height + 'px';
    block.innerHTML = `
      <div class="cc-code">${escapeHtml(course.name)}</div>
      <div class="cc-type">${escapeHtml(course.type || 'Lecture')}</div>
      <div class="cc-time">${course.start} - ${course.end}</div>
      ${course.location ? `<div class="cc-loc">${escapeHtml(course.location)}</div>` : ''}
    `;
    block._course = course;
    block.onclick = (ev) => showPopupCourseMenu(ev, course);
    block.addEventListener('pointerdown', (ev) => startCourseDrag(ev, course, block));
    grid.appendChild(block);
  }

  dates.forEach((date, column) => {
    const dayCourses = coursesForDate(date, getDateInfo(date), courses);
    dayCourses.forEach(course => renderCourseBlock(course, column));
  });

  // 有具体时间的事项画在格子里；全天事项已放在表头
  events.forEach(e => {
    if (e.allDay) return;
    const view = Model.presentEvent(e);
    if (!view.date || !view.start) return;
    const ed = new Date(view.date + 'T00:00:00');
    const dk = dateKey(ed);
    if (!dates.some(d => dateKey(d) === dk)) return;
    if (dk < todayKey) return;

    const wk = ed.getDay();
    let startMin = timeToMinutes(view.start);
    let endMin = timeToMinutes(view.end || view.start);
    if (view.type === 'deadline' && endMin <= startMin) endMin = startMin + 30;
    if (endMin <= TT_START_MIN || startMin >= TT_END_MIN) return;
    startMin = Math.max(startMin, TT_START_MIN);
    endMin = Math.min(endMin, TT_END_MIN);

    const pos = positionBlock(wk, startMin, endMin);
    if (!pos || pos.height < 10) return;

    const block = document.createElement('div');
    block.className = 'tt-course ' + view.type + (view.url ? ' has-url' : '');
    block.style.top = pos.top + 'px';
    block.style.left = pos.left + 'px';
    block.style.width = pos.width + 'px';
    block.style.height = pos.height + 'px';
    block.innerHTML = `
      <div class="cc-code">${escapeHtml(view.title)} ${view.url ? uiIcon('link') : ''}</div>
      <div class="cc-type">${Model.typeLabel(view.type)}</div>
      <div class="cc-time">${escapeHtml(Model.timeLabel(view))}</div>
      ${view.location ? `<div class="cc-loc">${escapeHtml(view.location)}</div>` : ''}
    `;
    block.onclick = (ev) => showPopupEventMenu(ev, e);
    grid.appendChild(block);
  });

  renderLegend();
  decorateAttachmentBadges();
}

function renderLegend() {
  const legend = document.getElementById('ttLegend');
  legend.innerHTML = `
    <div class="legend-item"><span class="legend-dot course"></span>课程</div>
    <div class="legend-item"><span class="legend-dot exam"></span>考试</div>
    <div class="legend-item"><span class="legend-dot event"></span>事项</div>
    <div class="legend-item"><span class="legend-dot deadline"></span>截止</div>
    <div class="legend-item"><span class="legend-dot holiday"></span>假期</div>
    <div class="legend-item"><span class="legend-dot exam-period"></span>考试周</div>
    <div class="legend-item"><span class="legend-dot independent"></span>探索期</div>
    <div class="legend-item"><span class="legend-dot makeup"></span>补课</div>
  `;
}
