// Настройки сайта. Под нового клиента меняются только эти строки.
window.SITE_CONFIG = {
  sheetId: '1fkfGMH32CuEg7GJuJg2uLyMHrB-qH3p3KIMmW3UigIg',       // ID Google Таблицы: часть ссылки между /d/ и /edit. Пусто = данные из data.js
  formUrl: 'https://script.google.com/macros/s/AKfycbztsUmVnd8JDC-0oIIma0t-3jpk3gOo7SHZlOV9iP9CGKfS46dlHTDmyY_nWQDUET7kBg/exec',       // адрес веб-приложения Apps Script (заявки в Telegram). Пусто = демо, заявка не уходит
  demo: true,        // плашка «Шаблон» и кнопка «Открыть таблицу». Для клиента: false
  demoTab: 'Услуги', // какой лист показывать в демо-таблице
  backUrl: '../../portfolio/sites/index.html#templates',
  currency: '₸'
};
