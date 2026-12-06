// Бритва: время записи из настройки «запись» (например 10:00–20:00, шаг 30 минут),
// прошедшее время на сегодня недоступно, кнопка «Записаться к мастеру» заполняет форму.
(() => {
  const $ = s => document.querySelector(s);
  const STEP = 30; // минут между слотами
  const iso = d => new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
  const toMin = s => { const m = /(\d{1,2})[:.](\d{2})/.exec(s || ''); return m ? +m[1] * 60 + +m[2] : null; };
  const fmt = m => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');

  function slots() {
    const S = window.SITE, sel = $('[data-slots]'), f = sel.form;
    const range = (S.get('запись') || S.get('часы') || '10:00–20:00').split(/[–—-]/);
    const from = toMin(range[0]) ?? 600, to = toMin(range[1]) ?? 1200;
    const now = new Date(), today = f.elements['Дата'].value === iso(now);
    const nowMin = now.getHours() * 60 + now.getMinutes();
    const keep = sel.value, first = sel.options[0];
    sel.replaceChildren(first);
    for (let m = from; m <= to; m += STEP) {
      const o = new Option(fmt(m), fmt(m));
      if (today && m <= nowMin + 30) o.disabled = true;
      sel.append(o);
    }
    if ([...sel.options].some(o => o.value === keep && !o.disabled)) sel.value = keep;
  }

  document.addEventListener('DOMContentLoaded', () => {
    const f = $('#form form');
    f.elements['Дата'].min = iso(new Date());
    f.elements['Дата'].addEventListener('change', slots);
    document.addEventListener('click', e => {
      const b = e.target.closest('[data-master]');
      if (!b) return;
      f.elements['Мастер'].value = b.dataset.master;
      $('#form').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth', block: 'start' });
      f.elements['Услуга'].focus({ preventScroll: true });
    });
  });
  document.addEventListener('site:render', slots);
})();
