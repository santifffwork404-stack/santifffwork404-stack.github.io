// Шатун: точки на схеме машины открывают нужную вкладку цен, «Записаться» в строке цены заполняет форму.
// Точки привязаны к категориям таблицы через data-cat в index.html. Переименовали категорию: поправьте data-cat.
(() => {
  const $ = s => document.querySelector(s);
  const smooth = () => (matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth');

  function mark() {
    const cur = ($('#price-list') || {}).dataset?.active;
    document.querySelectorAll('.spot').forEach(b => b.setAttribute('aria-pressed', b.dataset.cat === cur));
  }

  document.addEventListener('click', e => {
    const spot = e.target.closest('.spot');
    if (spot) {
      window.SITE.showGroup('price-list', spot.dataset.cat);
      $('#prices').scrollIntoView({ behavior: smooth(), block: 'start' });
      return;
    }
    const go = e.target.closest('[data-service]');
    if (go) {
      const f = $('#form form');
      f.elements['Услуга'].value = go.dataset.service;
      $('#form').scrollIntoView({ behavior: smooth(), block: 'start' });
      f.elements['Имя'].focus({ preventScroll: true });
    }
  });
  document.addEventListener('site:render', mark);
  document.addEventListener('site:tab', mark);
})();
