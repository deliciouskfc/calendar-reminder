(() => {
  const THEME_KEY = 'calendar_theme';
  const stamp = '<img class="entry-stamp" src="./brand.svg" alt="">';
  const warmArt = `<svg class="entry-warm-art" viewBox="0 0 280 280" fill="none" aria-hidden="true">
    <circle cx="170" cy="170" r="112" fill="rgba(255, 253, 249, 0.24)"/>
    <circle cx="184" cy="184" r="76" fill="rgba(255, 253, 249, 0.28)"/>
    <circle cx="196" cy="196" r="42" fill="rgba(242, 184, 102, 0.36)"/>
    <path d="M98 188c18-32 54-52 94-52" stroke="rgba(255, 253, 249, 0.55)" stroke-width="2" stroke-linecap="round"/>
  </svg>`;

  function timeGreeting() {
    const h = new Date().getHours();
    if (h < 6) return '夜深了，早点休息';
    if (h < 11) return '早安';
    if (h < 14) return '午安';
    if (h < 18) return '下午好';
    return '晚上好';
  }

  function applyTheme(theme) {
    const resolved = theme === 'dark' ? 'dark' : 'light';
    document.documentElement.dataset.theme = resolved;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = resolved === 'dark' ? '#181412' : '#faf5ee';
    const btn = document.getElementById('themeToggleBtn');
    if (btn) {
      const nextLabel = resolved === 'dark' ? '切换浅色模式' : '切换深色模式';
      btn.setAttribute('aria-label', nextLabel);
      btn.title = nextLabel;
      btn.innerHTML = `<svg class="ui-icon" width="18" height="18" aria-hidden="true" focusable="false"><use href="#ui-${resolved === 'dark' ? 'sun' : 'moon'}"></use></svg>`;
    }
  }

  function initTheme() {
    let saved = 'light';
    try {
      saved = localStorage.getItem(THEME_KEY) || 'light';
    } catch (e) {}
    applyTheme(saved);
    const btn = document.getElementById('themeToggleBtn');
    if (btn && !btn.dataset.bound) {
      btn.dataset.bound = 'true';
      btn.addEventListener('click', () => {
        const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
        try { localStorage.setItem(THEME_KEY, next); } catch (e) {}
        applyTheme(next);
      });
    }
    const desc = document.querySelector('.app-descriptor');
    if (desc) desc.textContent = timeGreeting();
  }

  function enhanceCard(overlay) {
    const card = overlay.querySelector('.lock-card');
    if (!card || card.dataset.designed) return;
    card.dataset.designed = 'true';

    const today = new Date();
    const dayNum = String(today.getDate()).padStart(2, '0');
    const monthDay = today.toLocaleDateString('zh-CN', { year: 'numeric', month: 'long' });
    const weekday = today.toLocaleDateString('zh-CN', { weekday: 'long' });
    const greet = timeGreeting();

    const shell = document.createElement('div');
    shell.className = 'entry-shell';

    const cover = document.createElement('aside');
    cover.className = 'entry-cover';
    cover.innerHTML = `
      ${warmArt}
      <div class="entry-wordmark">${stamp}<strong>日序</strong><span class="entry-tag">校园日程</span></div>
      <div class="entry-hero">
        <div class="entry-day-display">
          <div class="entry-day-num">${dayNum}</div>
          <div class="entry-day-side">
            <span class="entry-live-pill"><i></i>${greet}</span>
            <time class="entry-date">${monthDay}<br>${weekday}</time>
          </div>
        </div>
        <h1>校园日历与周课表</h1>
        <p class="entry-wish">把课程、考试与生活小事，都安排得从容有序。</p>
      </div>
      <div class="entry-foot">
        <span>CUHK-Shenzhen 2026–27</span>
        <span>·</span>
        <span>月历排期</span>
        <span>·</span>
        <span>课表云同步</span>
      </div>`;

    card.parentNode.insertBefore(shell, card);
    shell.appendChild(cover);
    shell.appendChild(card);

    const brand = card.querySelector('.planner-brand');
    if (brand) brand.hidden = true;

    const fields = {
      authEmail: ['邮箱', 'name@example.com'],
      authPw: ['密码', '输入密码'],
      authPw1: ['设置密码', '至少 6 位字符'],
      authPw2: ['确认密码', '再次输入密码']
    };
    for (const input of card.querySelectorAll('.lock-input')) {
      const field = fields[input.id];
      if (!field) continue;
      const label = document.createElement('label');
      label.className = 'entry-field-label';
      label.htmlFor = input.id;
      label.textContent = field[0];
      input.placeholder = field[1];
      input.before(label);
    }
    const error = card.querySelector('.lock-err');
    if (error) error.setAttribute('aria-live', 'polite');
  }

  function init() {
    initTheme();
    const overlay = document.getElementById('lockOverlay');
    if (overlay) {
      enhanceCard(overlay);
      new MutationObserver(() => enhanceCard(overlay)).observe(overlay, { childList: true });
    }
    const splash = document.querySelector('#splashScreen .splash-title');
    if (splash) splash.textContent = '日序';
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();
