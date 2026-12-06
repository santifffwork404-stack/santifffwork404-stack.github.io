// Настройки сайта. Под нового клиента меняются только эти строки.
window.SITE_CONFIG = {
  sheetId: '1CWDRLrvWN8Akj4yPOA6kTr_G6Vq7cr4qU2GWCunE1D0',       // ID Google Таблицы: часть ссылки между /d/ и /edit. Пусто = данные из data.js
  formUrl: 'https://script.google.com/macros/s/AKfycbyHl2EpSQu6cSSyah-XYi0hbtUtI5ZZVKaxZGGD78leefe6RGIhKYwkoEcAasSN4Tbu/exec',       // адрес веб-приложения Apps Script (заявки в Telegram). Пусто = демо, заявка не уходит
  demo: true,        // плашка «Шаблон» и кнопка «Открыть таблицу». Для клиента: false
  demoTab: 'Номера', // какой лист показывать в демо-таблице
  backUrl: '../../portfolio/sites/index.html#templates',
  currency: '₸'
};
