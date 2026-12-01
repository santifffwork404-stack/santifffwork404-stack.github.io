(() => {
  const d = document, root = d.documentElement, $ = (s, c = d) => c.querySelector(s), $$ = (s, c = d) => [...c.querySelectorAll(s)];
  const calm = matchMedia('(prefers-reduced-motion:reduce)');
  const base = root.dataset.base || '';
  const store = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { } } };

  // Шапка и меню
  const top = $('.top'), nav = $('.nav'), burger = $('.burger');
  const onScroll = () => top && top.classList.toggle('on', scrollY > 8);
  addEventListener('scroll', onScroll, { passive: true }); onScroll();
  if (burger) {
    const set = o => { nav.classList.toggle('open', o); burger.setAttribute('aria-expanded', o); };
    burger.onclick = () => set(!nav.classList.contains('open'));
    nav.onclick = e => e.target.closest('a') && set(false);
    addEventListener('keydown', e => { if (e.key === 'Escape' && nav.classList.contains('open')) { set(false); burger.focus(); } });
  }

  // Появление блоков
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' });
  $$('.rv').forEach(e => io.observe(e));

  // Свет за курсором и магнитная кнопка
  if (matchMedia('(hover:hover)').matches) {
    $$('.card').forEach(c => c.addEventListener('pointermove', e => {
      const r = c.getBoundingClientRect();
      c.style.setProperty('--mx', e.clientX - r.left + 'px'); c.style.setProperty('--my', e.clientY - r.top + 'px');
    }));
    $$('[data-magnet]').forEach(b => {
      b.addEventListener('pointermove', e => {
        if (calm.matches) return;
        const r = b.getBoundingClientRect();
        b.style.setProperty('--x', (e.clientX - r.left - r.width / 2) * .16 + 'px');
        b.style.setProperty('--y', (e.clientY - r.top - r.height / 2) * .24 + 'px');
      });
      b.addEventListener('pointerleave', () => { b.style.setProperty('--x', '0px'); b.style.setProperty('--y', '0px'); });
    });
  }

  // Переход наружу: ссылка открывается в новой вкладке, здесь показываем «Спасибо»
  $$('a[data-to]').forEach(a => a.addEventListener('click', e => {
    if (e.button || e.ctrlKey || e.metaKey || e.shiftKey) return;
    track('outbound_click', { target: a.dataset.to });
    setTimeout(() => { location.href = base + 'spasibo.html?to=' + a.dataset.to; }, 350);
  }));

  // Форма: собирает сообщение и открывает личку в Telegram
  const form = $('#ask');
  if (form) {
    const pre = new URLSearchParams(location.search).get('task');
    if (pre && [...form.task.options].some(o => o.value === pre)) form.task.value = pre;
    const check = f => {
      const bad = !f.value.trim(), err = $('#e-' + f.name);
      f.setAttribute('aria-invalid', bad); err.textContent = bad ? f.dataset.err : '';
      return !bad;
    };
    const req = [form.who, form.msg];
    req.forEach(f => f.addEventListener('input', () => f.getAttribute('aria-invalid') === 'true' && check(f)));
    form.addEventListener('submit', e => {
      e.preventDefault();
      const bad = req.filter(f => !check(f));
      if (bad.length) { bad[0].focus(); return; }
      const t = `Здравствуйте! Меня зовут ${form.who.value.trim()}.\nЗадача: ${form.task.value}.\n${form.msg.value.trim()}`;
      const url = 'https://t.me/shalsahv?text=' + encodeURIComponent(t);
      try { sessionStorage.setItem('tgdraft', url); } catch { }
      const w = open(url, '_blank'); if (w) w.opener = null;
      track('form_open_telegram', { task: form.task.value });
      location.href = base + 'spasibo.html?to=form';
    });
  }

  // Страница «Спасибо»
  const ty = $('#ty');
  if (ty) {
    const T = {
      form: ['Спасибо! Остался один шаг', 'Telegram открылся в новой вкладке с готовым текстом. Нажмите там «Отправить», чтобы я его получил.', 'Открыть Telegram еще раз', 'https://t.me/shalsahv'],
      dm: ['Спасибо! Жду сообщение', 'Личные сообщения @shalsahv открылись в новой вкладке.', 'Открыть личные сообщения', 'https://t.me/shalsahv'],
      channel: ['Спасибо, что заглянули в канал', 'Telegram-канал S.N.T.F 404 открылся в новой вкладке.', 'Открыть канал', 'https://t.me/Santif404'],
      tiktok: ['Спасибо, что смотрите', 'TikTok @santifff.tech404 открылся в новой вкладке.', 'Открыть TikTok', 'https://www.tiktok.com/@santifff.tech404']
    };
    const k = new URLSearchParams(location.search).get('to'), v = Object.hasOwn(T, k || '') ? T[k] : null;
    if (v) {
      $('h1', ty).textContent = v[0]; $('.lead', ty).textContent = v[1];
      const a = $('#again'); a.hidden = false; $('span', a).textContent = v[2]; a.href = v[3];
      if (k === 'form') { try { const s = sessionStorage.getItem('tgdraft') || ''; if (s.startsWith('https://t.me/shalsahv?text=')) a.href = s; } catch { } }
    }
  }

  // Аналитика: только с настоящим ID и после согласия
  const id = (window.SITE || {}).GA_ID || '', real = /^G-[A-Z0-9]{6,}$/.test(id) && !/^G-X+$/.test(id);
  function track(n, p) { if (window.gtag) window.gtag('event', n, p); }
  function load() {
    window.dataLayer = window.dataLayer || []; window.gtag = function () { dataLayer.push(arguments); };
    gtag('js', new Date()); gtag('config', id);
    const s = d.createElement('script'); s.async = true; s.src = 'https://www.googletagmanager.com/gtag/js?id=' + id; d.head.append(s);
  }
  if (real) {
    const c = store.get('ga');
    if (c === 'yes') load();
    else if (c !== 'no') {
      const b = d.createElement('section'); b.className = 'cookie'; b.setAttribute('aria-label', 'Согласие на аналитику');
      b.innerHTML = '<p>Можно считать посещения через Google Analytics? Сайт поставит cookie.</p><div><button class="btn btn-a btn-s" data-v="yes">Можно</button><button class="btn btn-b btn-s" data-v="no">Не надо</button></div>';
      b.onclick = e => { const v = e.target.dataset.v; if (!v) return; store.set('ga', v); b.remove(); if (v === 'yes') load(); };
      d.body.append(b);
    }
  }

  // Облако точек: звезда, которая собирается в лого или окно сайта
  const cv = $('#cloud');
  if (!cv) return;
  const cx = cv.getContext('2d'), N = innerWidth < 900 ? 1100 : 2200;
  const rnd = (() => { let s = 404; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
  const starPt = () => {
    const t = rnd() * Math.PI * 2, r = Math.pow(rnd(), .62), c = Math.cos(t), s = Math.sin(t);
    return [r * c * c * c * 1.08, r * s * s * s * 1.08, (rnd() < .5 ? -1 : 1) * .26 * Math.pow(1 - r, 1.2)];
  };
  const draw = fn => {
    const S = 260, o = d.createElement('canvas'); o.width = o.height = S; const g = o.getContext('2d', { willReadFrequently: true });
    g.fillStyle = g.strokeStyle = '#fff'; g.lineWidth = 7; fn(g, S);
    const px = g.getImageData(0, 0, S, S).data, hit = [];
    for (let i = 0; i < S * S; i++) if (px[i * 4 + 3] > 120) hit.push(i);
    return Array.from({ length: N }, () => { const i = hit[(rnd() * hit.length) | 0]; return [((i % S) + rnd()) / S * 2 - 1, (((i / S) | 0) + rnd()) / S * 2 - 1, (rnd() - .5) * .12]; });
  };
  const rr = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); };
  const astro = (g, x, y, R) => { g.beginPath(); for (let i = 0; i <= 120; i++) { const t = i / 120 * Math.PI * 2; g.lineTo(x + R * Math.cos(t) ** 3, y + R * Math.sin(t) ** 3); } g.fill(); };
  const shapes = {
    star: () => Array.from({ length: N }, starPt),
    logo: () => draw((g, S) => { g.beginPath(); g.arc(S / 2, S / 2, 104, 0, 7); g.stroke(); g.beginPath(); g.arc(S / 2, S / 2, 88, 0, 7); g.lineWidth = 2; g.stroke(); astro(g, S / 2, S / 2, 78); }),
    site: () => draw((g, S) => { rr(g, 12, 46, 236, 168, 14); g.stroke(); g.fillRect(12, 78, 236, 4); [30, 46, 62].forEach(x => { g.beginPath(); g.arc(x, 63, 5, 0, 7); g.fill(); }); rr(g, 32, 100, 96, 16, 5); g.fill(); rr(g, 32, 126, 72, 10, 5); g.fill(); rr(g, 32, 166, 56, 22, 8); g.fill(); rr(g, 150, 100, 78, 92, 10); g.fill(); }),
    404: () => draw((g, S) => { g.font = '700 122px Unbounded, Arial Black, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; const w = g.measureText('404').width; g.translate(S / 2, S / 2); g.scale(Math.min(1, 250 / w), Math.min(1, 250 / w)); g.fillText('404', 0, 0); })
  };
  const memo = {}, get = k => memo[k] || (memo[k] = shapes[k]());
  const home = cv.dataset.shape || 'star';
  let cur, to, W, H, want = home, ry = 0, rx = 0, px = 0, py = 0, run = false, raf = 0;
  const size = () => { const r = cv.getBoundingClientRect(), k = Math.min(devicePixelRatio || 1, 2); W = r.width; H = r.height; cv.width = W * k; cv.height = H * k; cx.setTransform(k, 0, 0, k, 0, 0); };
  const paint = t => {
    cx.clearRect(0, 0, W, H);
    const R = Math.min(W, H) * .47, spin = want === 'star' ? 1 : .35;
    const ay = (calm.matches ? 0 : Math.sin(t / 2600) * .55 * spin) + ry, ax = rx, cy = Math.cos(ay), sy = Math.sin(ay), cxx = Math.cos(ax), sx = Math.sin(ax);
    for (let i = 0; i < N; i++) {
      const p = cur[i], x = p[0] * cy + p[2] * sy, z0 = p[2] * cy - p[0] * sy, y = p[1] * cxx - z0 * sx, z = z0 * cxx + p[1] * sx;
      const f = 1 / (1.9 - z * .6) * 1.9, m = (z + 1) / 2, s = .9 + m * 1.7;
      cx.fillStyle = m > .62 ? '#eef3ff' : m > .5 ? '#8fb8ff' : m > .38 ? '#3f78ff' : '#2448a8';
      cx.fillRect(W / 2 + x * R * f, H / 2 + y * R * f, s, s);
    }
  };
  const tick = t => {
    for (let i = 0; i < N; i++) { const a = cur[i], b = to[i], k = .055 + (i % 9) * .009; a[0] += (b[0] - a[0]) * k; a[1] += (b[1] - a[1]) * k; a[2] += (b[2] - a[2]) * k; }
    ry += (px * .5 - ry) * .06; rx += (py * .35 - rx) * .06;
    paint(t); raf = run ? requestAnimationFrame(tick) : 0;
  };
  const morph = k => { want = k; to = get(k); if (calm.matches) { cur = to.map(p => [...p]); paint(0); } };
  const go = v => { run = v && !calm.matches && !d.hidden; if (run && !raf) raf = requestAnimationFrame(tick); };
  const start = () => {
    size(); to = get(home);
    cur = calm.matches ? to.map(p => [...p]) : to.map(() => { const a = rnd() * 6.283, r = .6 + rnd() * 1.1; return [Math.cos(a) * r, Math.sin(a) * r, rnd() - .5]; });
    paint(0);
    let vis = true;
    new IntersectionObserver(e => { vis = e[0].isIntersecting; go(vis); }).observe(cv);
    d.addEventListener('visibilitychange', () => go(vis));
    calm.addEventListener('change', () => { if (calm.matches) { go(false); morph(want); } else go(vis); });
    addEventListener('resize', () => { size(); paint(0); });
    addEventListener('pointermove', e => { px = e.clientX / innerWidth * 2 - 1; py = e.clientY / innerHeight * 2 - 1; }, { passive: true });
    $$('[data-shape-to]').forEach(a => {
      const on = () => morph(a.dataset.shapeTo), off = () => morph(home);
      a.addEventListener('pointerenter', on); a.addEventListener('focus', on); a.addEventListener('pointerleave', off); a.addEventListener('blur', off);
    });
  };
  home === '404' && d.fonts ? d.fonts.load('700 122px Unbounded', '404').finally(start) : start();
})();
