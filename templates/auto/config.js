// Настройки сайта. Под нового клиента меняются только эти строки.
window.SITE_CONFIG = {
  sheetId: '',       // ID Google Таблицы: часть ссылки между /d/ и /edit. Пусто = данные из data.js
  formUrl: '',       // адрес веб-приложения Apps Script (заявки в Telegram). Пусто = демо, заявка не уходит
  demo: true,        // плашка «Шаблон» и кнопка «Открыть таблицу». Для клиента: false
  demoTab: 'Услуги', // какой лист показывать в демо-таблице
  backUrl: '../../portfolio/sites/index.html#templates',
  currency: '₸'
};
