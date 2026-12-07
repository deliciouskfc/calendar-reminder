// 从 08:00 到 22:00，每 30 分钟一行
const TT_START_MIN = 8 * 60;   // 480
const TT_END_MIN = 22 * 60;    // 1320
const TT_SLOT_MIN = 30;
const TT_ROW_COUNT = (TT_END_MIN - TT_START_MIN) / TT_SLOT_MIN; // 28
const TT_ROW_H = 28; // px per half-hour row

function courseTone(name) {
  const prefix = String(name || '').trim().split(/[\s\-_]/)[0].toUpperCase();
  let hash = 0;
  for (let i = 0; i < prefix.length; i++) {
    hash = (hash * 31 + prefix.charCodeAt(i)) >>> 0;
  }
  return hash % 7;
}

// Compute side-by-side lane placement for overlapping items within a single day column.
function assignOverlapLanes(items) {
  items.sort((a, b) => a.startMin - b.startMin || b.endMin - a.endMin);
  let i = 0;
  while (i < items.length) {
    let clusterEnd = items[i].endMin;
    let j = i + 1;
    while (j < items.length && items[j].startMin < clusterEnd) {
      clusterEnd = Math.max(clusterEnd, items[j].endMin);
      j++;
    }
    const laneEnds = [];
    for (let k = i; k < j; k++) {
      let lane = laneEnds.findIndex(end => end <= items[k].startMin);
      if (lane === -1) {
        lane = laneEnds.length;
        laneEnds.push(items[k].endMin);
      } else {
        laneEnds[lane] = items[k].endMin;
      }
      items[k].lane = lane;
    }
    for (let k = i; k < j; k++) {
      items[k].laneCount = laneEnds.length;
    }
    i = j;
  }
}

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
    `${pad(first.getMonth()+1)}/${pad(first.getDate())} — ${pad(last.getMonth()+1)}/${pad(last.getDate())}`;

  const grid = document.getElementById('ttGrid');
  grid.innerHTML = '';

  let alldayMax = 0;
  dates.forEach(d => {
    const dk = dateKey(d);
    if (dk < todayKey) return;
    const n = events.filter(e => e.allDay && e.date === dk).length;
    if (n > alldayMax) alldayMax = n;
  });
  const HEADER_H = 48 + alldayMax * 19;
  const ROW_H = TT_ROW_H; // 28px
  const TIME_COL_W = 70;
  const TOTAL_H = HEADER_H + TT_ROW_COUNT * ROW_H;

  grid.style.gridTemplateRows = `${HEADER_H}px repeat(${TT_ROW_COUNT}, ${ROW_H}px)`;
  grid.style.gridTemplateColumns = `${TIME_COL_W}px repeat(7, 1fr)`;
  grid.style.height = TOTAL_H + 'px';

  // === 背景网格层 ===
  const bg = document.createElement('div');
  bg.className = 'tt-bg';
  bg.innerHTML = '';
  for (let col = 0; col < 7; col++) {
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

  // === 表头 ===
  const timeHeader = document.createElement('div');
  timeHeader.className = 'tt-header';
  timeHeader.style.gridRow = '1';
  timeHeader.style.height = HEADER_H + 'px';
  timeHeader.style.gridColumn = '1';
  timeHeader.textContent = 'TIME';
  grid.appendChild(timeHeader);

  const headerCols = [];
  let todayColIndex = -1;
  for (let i = 0; i < 7; i++) {
    const d = dates[i];
    const dk = dateKey(d);
    const isWeekend = i >= 5;
    const isToday = dk === todayKey;
    if (isToday) todayColIndex = i;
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
    if (info.week) subLabel += ` · W${info.week}`;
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

  // === 时间标签列 ===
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

  // === 收集每周所有定位块并计算并排分列 ===
  void grid.offsetWidth;

  const gridRect = grid.getBoundingClientRect();
  const colRects = headerCols.map(h => {
    const r = h.getBoundingClientRect();
    return { left: r.left - gridRect.left, right: r.right - gridRect.left, width: r.width };
  });

  ttLayout = { grid, colRects, headerTop: HEADER_H, rowH: ROW_H, slotMin: TT_SLOT_MIN, startMin: TT_START_MIN, endMin: TT_END_MIN, rowCount: TT_ROW_COUNT };

  const colItems = Array.from({ length: 7 }, () => []);

  dates.forEach((date, column) => {
    const dayCourses = coursesForDate(date, getDateInfo(date), courses);
    dayCourses.forEach(course => {
      const startMin = timeToMinutes(course.start);
      const endMin = timeToMinutes(course.end);
      if (startMin < TT_START_MIN || endMin > TT_END_MIN || endMin <= startMin) return;
      colItems[column].push({ kind: 'course', startMin, endMin, course });
    });
  });

  events.forEach(e => {
    if (e.allDay) return;
    const view = Model.presentEvent(e);
    if (!view.date || !view.start) return;
    const ed = new Date(view.date + 'T00:00:00');
    const dk = dateKey(ed);
    const colIndex = dates.findIndex(d => dateKey(d) === dk);
    if (colIndex === -1 || dk < todayKey) return;

    let startMin = timeToMinutes(view.start);
    let endMin = timeToMinutes(view.end || view.start);
    if (view.type === 'deadline' && endMin <= startMin) endMin = startMin + 30;
    if (endMin <= TT_START_MIN || startMin >= TT_END_MIN) return;
    startMin = Math.max(startMin, TT_START_MIN);
    endMin = Math.min(endMin, TT_END_MIN);
    if (endMin <= startMin) return;
    colItems[colIndex].push({ kind: 'event', startMin, endMin, event: e, view });
  });

  colItems.forEach((items, colIndex) => {
    const col = colRects[colIndex];
    if (!col || !items.length) return;
    assignOverlapLanes(items);

    const padX = 3;
    const laneGap = 3;
    const usableW = col.width - padX * 2;

    items.forEach(item => {
      const top = HEADER_H + (item.startMin - TT_START_MIN) / TT_SLOT_MIN * ROW_H;
      const height = (item.endMin - item.startMin) / TT_SLOT_MIN * ROW_H - 3;
      if (height < 10) return;

      const laneW = (usableW - laneGap * (item.laneCount - 1)) / item.laneCount;
      const left = col.left + padX + item.lane * (laneW + laneGap);
      const isTiny = height < 36;
      const isCompact = !isTiny && height < 56;
      const sizeCls = isTiny ? ' is-tiny' : (isCompact ? ' is-compact' : '');

      const block = document.createElement('div');
      block.style.top = top + 'px';
      block.style.left = left + 'px';
      block.style.width = laneW + 'px';
      block.style.height = height + 'px';

      if (item.kind === 'course') {
        const course = item.course;
        block.className = 'tt-course' + (course.url ? ' has-url' : '') + sizeCls;
        block.dataset.tone = String(courseTone(course.name));
        block.innerHTML = `
          <div class="cc-code">${escapeHtml(course.name)}</div>
          <div class="cc-type">${escapeHtml(course.type || 'Lecture')}</div>
          <div class="cc-time">${course.start} – ${course.end}</div>
          ${course.location ? `<div class="cc-loc">${escapeHtml(course.location)}</div>` : ''}
        `;
        block._course = course;
        block.onclick = (ev) => showPopupCourseMenu(ev, course);
        block.addEventListener('pointerdown', (ev) => startCourseDrag(ev, course, block));
      } else {
        const { event, view } = item;
        block.className = 'tt-course ' + view.type + (view.url ? ' has-url' : '') + sizeCls;
        block.innerHTML = `
          <div class="cc-code">${escapeHtml(view.title)} ${view.url ? uiIcon('link') : ''}</div>
          <div class="cc-type">${Model.typeLabel(view.type)}</div>
          <div class="cc-time">${escapeHtml(Model.timeLabel(view))}</div>
          ${view.location ? `<div class="cc-loc">${escapeHtml(view.location)}</div>` : ''}
        `;
        block.onclick = (ev) => showPopupEventMenu(ev, event);
      }
      grid.appendChild(block);
    });
  });

  // 当前时间指示线（在今日列内且 08:00–22:00 之间时显示）
  if (todayColIndex >= 0 && colRects[todayColIndex]) {
    const nowMin = today.getHours() * 60 + today.getMinutes();
    if (nowMin >= TT_START_MIN && nowMin <= TT_END_MIN) {
      const col = colRects[todayColIndex];
      const nowLine = document.createElement('div');
      nowLine.className = 'tt-now-line';
      nowLine.style.top = (HEADER_H + (nowMin - TT_START_MIN) / TT_SLOT_MIN * ROW_H) + 'px';
      nowLine.style.left = col.left + 'px';
      nowLine.style.width = col.width + 'px';
      grid.appendChild(nowLine);
    }
  }

  renderLegend();
  decorateAttachmentBadges();
}

function renderLegend() {
  const legend = document.getElementById('ttLegend');
  legend.innerHTML = `
    <div class="legend-item"><span class="legend-dot course"></span>课程（按学科配色）</div>
    <div class="legend-item"><span class="legend-dot exam"></span>考试</div>
    <div class="legend-item"><span class="legend-dot event"></span>事项</div>
    <div class="legend-item"><span class="legend-dot deadline"></span>截止</div>
    <div class="legend-item"><span class="legend-dot holiday"></span>假期</div>
    <div class="legend-item"><span class="legend-dot exam-period"></span>考试周</div>
    <div class="legend-item"><span class="legend-dot independent"></span>探索期</div>
    <div class="legend-item"><span class="legend-dot makeup"></span>补课</div>
  `;
}
