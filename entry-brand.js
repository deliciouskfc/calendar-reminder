(() => {
  const stamp = '<img class="entry-stamp" src="./brand.svg" alt="">';
  const dateFormat = new Intl.DateTimeFormat('zh-CN', { month: 'long', day: 'numeric' });

  function enhanceCard(overlay) {
    const card = overlay.querySelector('.lock-card');
    if (!card || card.dataset.designed) return;
    card.dataset.designed = 'true';

    const cover = document.createElement('aside');
    cover.className = 'entry-cover';
    cover.innerHTML = '<div class="entry-cover-head"><div class="entry-wordmark">' + stamp +
      '<strong>日序</strong></div><h1>校园日历与课表</h1><time class="entry-date"></time></div>';
    const today = new Date();
    cover.querySelector('time').textContent = dateFormat.format(today) + ' · ' + today.toLocaleDateString('zh-CN', { weekday: 'long' });
    card.before(cover);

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
    const overlay = document.getElementById('lockOverlay');
    if (!overlay) return;
    enhanceCard(overlay);
    new MutationObserver(() => enhanceCard(overlay)).observe(overlay, { childList: true });
    const splash = document.querySelector('#splashScreen .splash-title');
    if (splash) splash.textContent = '日序';
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
  else init();
})();
