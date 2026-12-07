function renderCalendar() {
  const year = currentView.getFullYear();
  const month = currentView.getMonth();
  const monthNames = ['一','二','三','四','五','六','七','八','九','十','十一','十二'];
  const yearMonth = currentView.toLocaleDateString('en-US', { month: 'long' }).toUpperCase();
  const monthNumEl = document.getElementById('monthNum');
  if (monthNumEl) monthNumEl.textContent = String(month + 1).padStart(2, '0');
  document.getElementById('monthKicker').textContent = year + ' · ' + yearMonth;
  document.getElementById('calendarTitle').textContent = monthNames[month] + '月';
  const reference = selectedDate && selectedDate.getFullYear() === year && selectedDate.getMonth() === month
    ? selectedDate : new Date(year, month, 1);
  const term = getDateInfo(reference);
  const monthLength = new Date(year, month + 1, 0).getDate();
  const contextParts = [term.semester, term.week && `第${term.week}周`].filter(Boolean);
  document.getElementById('monthContext').textContent =
    contextParts.length ? contextParts.join(' · ') : `${month+1}月1日 — ${month+1}月${monthLength}日`;

  const firstDay = new Date(year, month, 1);
  const startWeekday = firstDay.getDay();
  const daysInMonth = new Date(year, month+1, 0).getDate();
  const daysPrevMonth = new Date(year, month, 0).getDate();

  const grid = document.getElementById('daysGrid');
  grid.innerHTML = '';

  for (let i = startWeekday - 1; i >= 0; i--) {
    const d = daysPrevMonth - i;
    const cell = document.createElement('div');
    cell.className = 'day is-closed other-month';
    cell.setAttribute('aria-disabled', 'true');
    cell.innerHTML = `<div class="day-number">${d}</div>`;
    grid.appendChild(cell);
  }

  for (let d = 1; d <= daysInMonth; d++) {
    const date = new Date(year, month, d);
    const key = dateKey(date);
    const isPast = key < TODAY_KEY;
    const isToday = key === TODAY_KEY;
    const isSelected = selectedDate && key === dateKey(selectedDate);
    const info = getDateInfo(date);

    const cell = document.createElement(isPast ? 'div' : 'button');
    cell.className = isPast ? 'day is-closed past' : 'day is-open';
    if (!isPast) {
      cell.type = 'button';
      cell.setAttribute('aria-label', key);
      cell.setAttribute('aria-pressed', String(Boolean(isSelected)));
    }
    if (isPast) cell.setAttribute('aria-disabled', 'true');
    if (isToday) cell.classList.add('today');
    if (isSelected && !isPast) cell.classList.add('selected');

    // 特殊周底色（优先级：假期 > 考试 > 独立 > 补课）
    if (info.holiday) cell.classList.add('holiday');
    else if (info.exam) cell.classList.add('exam');
    else if (info.independent) cell.classList.add('independent');
    if (info.makeup) cell.classList.add('makeup');

    // 事件 pills（月历只显示考试、截止和事项）
    let pillsHtml = '';
    if (!isPast) {
      const dayEvents = events.filter(e => e.date === key).map(Model.presentEvent).sort(Model.compareEvents);

      if (dayEvents.length > 0) cell.classList.add('has-events');
      dayEvents.slice(0, 3).forEach(e => {
        const cls = 'pill-' + e.type;
        const label = e.title || Model.typeLabel(e.type);
        pillsHtml += `<div class="day-event-pill ${cls}">${escapeHtml(label)}</div>`;
      });
      if (dayEvents.length > 3) {
        pillsHtml += `<div class="day-event-pill pill-event">+${dayEvents.length - 3}</div>`;
      }
    }

    // 周次标签（学期内且有周次）
    const weekTag = (info.week && !isPast && (d === 1 || date.getDay() === 1 || isToday)) ? `<div class="day-week-tag">W${info.week}</div>` : '';
    // 节假日/补课标签
    const holidayLabel = info.holiday ? `<div class="day-holiday-label">${escapeHtml(info.holiday)}</div>` :
                         info.makeup ? `<div class="day-holiday-label">补课</div>` : '';

    cell.innerHTML = `${weekTag}<div class="day-number">${d}</div><div class="day-events">${pillsHtml}</div>${holidayLabel}`;
    if (!isPast) {
      cell.onclick = (event) => {
        selectedDate = date;
        renderCalendar();
        renderEventsList();
        renderSchedule();
        if (event.detail === 0) grid.querySelector('.selected')?.focus();
      };
    }
    grid.appendChild(cell);
  }

  const totalCells = startWeekday + daysInMonth;
  const tail = (7 - (totalCells % 7)) % 7;
  for (let i = 1; i <= tail; i++) {
    const cell = document.createElement('div');
    cell.className = 'day is-closed other-month';
    cell.setAttribute('aria-disabled', 'true');
    cell.innerHTML = `<div class="day-number">${i}</div>`;
    grid.appendChild(cell);
  }
}

function planningStart(key) {
  const now = new Date();
  const today = dateKey(now);
  if (key < today) return TT_END_MIN;
  if (key > today) return TT_START_MIN;
  const nextMinute = now.getHours() * 60 + now.getMinutes() + Number(now.getSeconds() > 0);
  return Math.max(TT_START_MIN, nextMinute);
}

function formatDurationShort(mins) {
  if (mins >= 60 && mins % 60 === 0) return `${mins / 60}h`;
  if (mins >= 60) return `${Math.floor(mins / 60)}h${mins % 60}m`;
  return `${mins}m`;
}

function renderInsights(entries, key) {
  const panel = document.getElementById('plannerInsights');
  const { conflicts, gaps } = analyzeAgenda(entries, planningStart(key), TT_END_MIN);
  panel.innerHTML = `
    <div class="day-tally"><strong>${entries.length}</strong>项安排</div>
    <details class="day-gaps">
      <summary><strong>${gaps.length}</strong>段可用空档</summary>
      <div class="gap-list"><small>08:00–22:00 内至少 30 分钟空闲时段，点击快速新建</small></div>
    </details>`;
  const list = panel.querySelector('.gap-list');
  for (const [from, to] of gaps) {
    const button = document.createElement('button');
    button.type = 'button';
    button.innerHTML = `<span>${uiIcon('plus')} ${minutesToStr(from)}–${minutesToStr(to)}</span><span class="gap-slot-dur">${formatDurationShort(to - from)}</span>`;
    button.onclick = () => {
      const availableFrom = Math.max(from, planningStart(key));
      if (to - availableFrom < 30) {
        renderEventsList();
        showToast('这段空档已不足 30 分钟，已更新当日安排');
        return;
      }
      openModal();
      document.getElementById('eventType').value = 'event';
      updateModalFields();
      document.getElementById('eventStart').value = minutesToStr(availableFrom);
      document.getElementById('eventEnd').value = minutesToStr(Math.min(to, availableFrom + 60));
      document.getElementById('eventTitle').focus();
    };
    list.append(button);
  }
  return conflicts;
}

function renderEventsList() {
  const list = document.getElementById('eventsList');
  const label = document.getElementById('selectedDateLabel');
  const heroDay = document.getElementById('agendaHeroDay');
  const todayChip = document.getElementById('agendaTodayChip');
  const jump = document.getElementById('jumpScheduleBtn');
  const panel = document.getElementById('plannerInsights');
  panel.replaceChildren();
  list.replaceChildren();
  jump.style.display = 'none';
  label.textContent = '';
  if (todayChip) todayChip.classList.remove('visible');

  if (!selectedDate) {
    if (heroDay) { heroDay.textContent = '--'; heroDay.classList.remove('is-today'); }
    list.innerHTML = `<div class="agenda-note"><span class="agenda-empty-mark">${uiIcon('calendar')}</span>选择日期查看安排</div>`;
    return;
  }

  const key = dateKey(selectedDate);
  const info = getDateInfo(selectedDate);
  const isToday = key === TODAY_KEY;
  if (heroDay) {
    heroDay.textContent = String(selectedDate.getDate()).padStart(2, '0');
    heroDay.classList.toggle('is-today', isToday);
  }
  if (todayChip) todayChip.classList.toggle('visible', isToday);

  const weekday = ['日','一','二','三','四','五','六'];
  const dateLabel = selectedDate.toLocaleDateString('zh-CN', { month: 'long', day: 'numeric' });
  label.textContent = [dateLabel, '周' + weekday[selectedDate.getDay()], info.semester,
    info.week && `第${info.week}周`, info.holiday, info.makeup?.name].filter(Boolean).join(' · ');

  if (key < TODAY_KEY) {
    list.innerHTML = `<div class="agenda-note"><span class="agenda-empty-mark">${uiIcon('history')}</span>此日期已过</div>`;
    return;
  }

  const entries = agendaForDate(selectedDate, info, courses, events);
  jump.style.display = entries.some(entry => entry.kind === 'course') ? 'block' : 'none';
  const conflicts = renderInsights(entries, key);
  const hint = info.makeup ? `补课日 · 按周${weekday[info.makeup.weekdayAs % 7]}课表上课`
    : info.holiday || (info.exam && '考试期') || (info.independent && '独立探索期');

  if (hint || !entries.length) {
    const note = document.createElement('div');
    note.className = entries.length ? 'agenda-note' : 'agenda-note agenda-empty';
    const text = [hint, !entries.length && '当天暂无日程安排'].filter(Boolean).join(' · ');
    note.innerHTML = `${!entries.length ? `<span class="agenda-empty-mark">${uiIcon('clock')}</span>` : ''}<span>${escapeHtml(text)}</span>`;
    list.append(note);
  }

  for (const entry of entries) {
    const { record, kind } = entry;
    const isCourse = kind === 'course';
    const card = document.createElement('article');
    card.className = 'agenda-item';
    card.dataset.kind = kind;
    const category = isCourse ? record.type : Model.typeLabel(kind);
    card.innerHTML = `
      <div class="agenda-meta"><time>${escapeHtml(Model.timeLabel(record))}</time>
        <span>${escapeHtml(category)}</span>${conflicts.has(entry) ? `<b>${uiIcon('alert')} 时间重叠</b>` : ''}</div>
      <div class="event-title">${escapeHtml(entry.title)}</div>
      ${record.location ? `<div class="event-location">${uiIcon('pin')} ${escapeHtml(record.location)}</div>` : ''}
      ${record.notes ? `<div class="event-notes">${escapeHtml(record.notes)}</div>` : ''}
      ${record.remind > 0 ? `<small>${uiIcon('bell')} 提前${formatRemind(record.remind)}提醒</small>` : ''}
      <div class="event-actions"><button type="button">编辑</button><button type="button" class="delete-btn">删除</button></div>`;
    const [edit, remove] = card.querySelectorAll('button');
    edit.onclick = () => isCourse ? editCourse(record.id) : editEvent(record.id);
    remove.onclick = () => isCourse ? deleteCourse(record.id) : deleteEvent(record.id);
    list.append(card);
  }
}
