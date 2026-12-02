// Булка: короткая анимация, когда цена на доске поменялась (например, в демо-таблице).
// Вкладки Кофе / Не кофе / Выпечка строит ядро из категорий таблицы.
(() => {
  const prices = new Map();
  document.addEventListener('site:render', () => {
    document.querySelectorAll('.board-in .row').forEach(row => {
      const name = row.querySelector('.nm').textContent, pr = row.querySelector('.pr');
      const was = prices.get(name);
      if (was !== undefined && was !== pr.textContent) { pr.classList.remove('changed'); void pr.offsetWidth; pr.classList.add('changed'); }
      prices.set(name, pr.textContent);
    });
  });
})();
