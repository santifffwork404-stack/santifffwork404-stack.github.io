// Настройки сайта. Под нового клиента меняются только эти строки.
window.SITE_CONFIG = {
  sheetId: '1JPUmusboouoNZsXsTL78VG48UbFPLOVts8WNZJm_jRk',       // ID Google Таблицы: часть ссылки между /d/ и /edit. Пусто = данные из data.js
  formUrl: 'https://script.google.com/macros/s/AKfycbyyoZAuMVsyaL0v14gFct9L5izicISjE9U9WNAbB4rr7riyTkqcU7fGsxxI4vkl8BYvew/exec',       // адрес веб-приложения Apps Script (заявки в Telegram). Пусто = демо, заявка не уходит
  demo: true,        // плашка «Шаблон» и кнопка «Открыть таблицу». Для клиента: false
  demoTab: 'Услуги', // какой лист показывать в демо-таблице
  backUrl: '../../portfolio/sites/index.html#templates',
  currency: '₸'
};
