// Тау: цена «от» на первом экране, даты брони, примерная сумма, кнопка «Выбрать этот номер».
(() => {
  const $ = s => document.querySelector(s);
  const iso = d => new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
  const nightsRu = n => n % 10 === 1 && n % 100 !== 11 ? 'ночь' : [2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100) ? 'ночи' : 'ночей';

  function sum() {
    const S = window.SITE, f = $('#book'); if (!S || !f) return;
    const a = f.elements['Заезд'].value, b = f.elements['Выезд'].value;
    const out = $('[data-sum]'), field = $('[data-sum-field]');
    const room = (S.data['Номера'] || []).find(r => r['название'] === f.elements['Номер'].value);
    const n = a && b ? Math.round((Date.parse(b) - Date.parse(a)) / 864e5) : 0;
    if (!room || n < 1) { out.textContent = ''; field.value = ''; return; }
    const guests = Math.max(1, +f.elements['Гостей'].value || 1);
    const perBed = /мест/i.test(room['за'] || '');
    const total = (+String(room['цена']).replace(/\D/g, '') || 0) * n * (perBed ? guests : 1);
    if (!total) { out.textContent = ''; field.value = ''; return; }
    const p = S.price(total);
    out.textContent = S.lang === 'kk' ? `${n} түн · шамамен ${p}` : `${n} ${nightsRu(n)} · примерно ${p}`;
    field.value = `${p} за ${n} ${nightsRu(n)}`;
  }

  document.addEventListener('DOMContentLoaded', () => {
    const f = $('#book'), a = f.elements['Заезд'], b = f.elements['Выезд'];
    a.min = iso(new Date());
    a.addEventListener('change', () => {
      const next = new Date(Date.parse(a.value) + 864e5);
      b.min = iso(next);
      if (!b.value || b.value <= a.value) b.value = iso(next);
    });
    f.addEventListener('input', sum); f.addEventListener('change', sum);
    document.addEventListener('site:sent', sum);
    document.addEventListener('click', e => {
      const btn = e.target.closest('[data-room]');
      if (!btn) return;
      f.elements['Номер'].value = btn.dataset.room; sum();
      f.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth', block: 'start' });
      (a.value ? f.elements['Имя'] : a).focus({ preventScroll: true });
    });
  });

  document.addEventListener('site:render', () => {
    const S = window.SITE, el = $('[data-min-price]');
    const prices = (S.data['Номера'] || []).filter(r => !/^нет$/i.test(r['показывать'] || '')).map(r => +String(r['цена']).replace(/\D/g, '')).filter(Boolean);
    if (el) el.textContent = prices.length ? (S.lang === 'kk' ? S.price(Math.min(...prices)) + '-ден' : 'от ' + S.price(Math.min(...prices))) : '';
    sum();
  });
})();
