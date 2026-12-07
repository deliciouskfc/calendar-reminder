(() => {
  const THEME_KEY = 'calendar_theme';
  const stamp = '<img class="entry-stamp" src="./brand.svg" alt="">';
  const dialArt = `<svg class="entry-dial-art" viewBox="0 0 280 280" fill="none" aria-hidden="true">
    <circle cx="140" cy="140" r="118" stroke="rgba(255,255,255,0.12)" stroke-width="1"/>
    <circle cx="140" cy="140" r="88" stroke="rgba(255,255,255,0.14)" stroke-width="1" stroke-dasharray="4 6"/>
    <circle cx="140" cy="140" r="52" stroke="rgba(255,255,255,0.18)" stroke-width="1"/>
    <path d="M140 16V44M140 236V264M16 140H44M236 140H264" stroke="rgba(255,255,255,0.22)" stroke-width="1.5"/>
    <path d="M140 140L196 84" stroke="#FF4422" stroke-width="2" stroke-linecap="round"/>
    <circle cx="196" cy="84" r="5" fill="#FF4422"/>
    <circle cx="140" cy="140" r="4" fill="#F3F5F9"/>
  </svg>`;

  function applyTheme(theme) {
    const resolved = theme === 'dark' ? 'dark' : 'light';
    document.documentElement.dataset.theme = resolved;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = resolved === 'dark' ? '#0a0c11' : '#0d1017';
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
  }

  function enhanceCard(overlay) {
    const card = overlay.querySelector('.lock-card');
    if (!card || card.dataset.designed) return;
    card.dataset.designed = 'true';

    const today = new Date();
    const dayNum = String(today.getDate()).padStart(2, '0');
    const enMonth = today.toLocaleDateString('en-US', { month: 'short' }).toUpperCase();
    const weekday = today.toLocaleDateString('zh-CN', { weekday: 'long' });

    const shell = document.createElement('div');
    shell.className = 'entry-shell';

    const cover = document.createElement('aside');
    cover.className = 'entry-cover';
    cover.innerHTML = `
      ${dialArt}
      <div class="entry-wordmark">${stamp}<strong>日序</strong><span class="entry-tag">CHRONO</span></div>
      <div class="entry-hero">
        <div class="entry-day-display">
          <div class="entry-day-num">${dayNum}</div>
          <div class="entry-day-side">
            <span class="entry-live-pill"><i></i>TODAY</span>
            <time class="entry-date">${enMonth} ${today.getFullYear()}<br>${weekday}</time>
          </div>
        </div>
        <h1>校园日历与周课表</h1>
      </div>
      <div class="entry-foot">
        <span>CUHK-SHENZHEN 2026–27</span>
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
