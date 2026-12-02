/**
 * Заявки с сайта → Telegram-бот + копия в отдельную закрытую таблицу «Заявки с сайта».
 * Один и тот же скрипт для всех шаблонов. Ставится в Google Таблицу клиента:
 * Расширения → Apps Script → вставить этот файл целиком → Сохранить.
 * Дальше по ИНСТРУКЦИЯ.md, шаг «Заявки в Telegram».
 *
 * Токен бота и получатели хранятся в свойствах скрипта, в коде их нет.
 * Заявки НЕ пишутся в таблицу с ценами: она открыта по ссылке, и телефоны клиентов увидел бы кто угодно.
 * Скрипт сам создает рядом закрытую таблицу «Заявки с сайта» на Диске владельца.
 * Подключение через меню таблицы «Заявки в Telegram» (появится после обновления страницы таблицы).
 */

var LIMIT_PER_10_MIN = 30;   // защита от спама: больше заявок за 10 минут не принимаем
var LEADS_NAME = 'Заявки с сайта';

/* ---------- Меню в таблице ---------- */

function onOpen() {
  SpreadsheetApp.getUi().createMenu('Заявки в Telegram')
    .addItem('1. Подключить бота', 'connectBot')
    .addItem('2. Добавить получателей', 'addRecipients')
    .addItem('3. Отправить тестовую заявку', 'sendTest')
    .addSeparator()
    .addItem('Открыть таблицу заявок', 'showLeads')
    .addItem('Кто получает заявки', 'showRecipients')
    .addItem('Убрать всех получателей', 'clearRecipients')
    .addToUi();
}

function connectBot() {
  var ui = SpreadsheetApp.getUi();
  var r = ui.prompt('Подключить бота', 'Вставьте токен бота от @BotFather (вида 123456789:AAE...):', ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() !== ui.Button.OK) return;
  var token = r.getResponseText().trim();
  var me = tg_(token, 'getMe', {});
  if (!me.ok) { ui.alert('Токен не подошел. Проверьте, что скопировали его целиком.\n\nОтвет Telegram: ' + (me.description || '')); return; }
  props_().setProperty('BOT_TOKEN', token);
  tg_(token, 'deleteWebhook', {});
  ui.alert('Бот @' + me.result.username + ' подключен.\n\nТеперь владелец (и все, кто должен получать заявки) пишет этому боту /start. Можно добавить бота в группу сотрудников и написать там /start.\n\nПотом выберите в меню «2. Добавить получателей».');
}

function addRecipients() {
  var ui = SpreadsheetApp.getUi();
  var token = props_().getProperty('BOT_TOKEN');
  if (!token) { ui.alert('Сначала «1. Подключить бота».'); return; }
  var up = tg_(token, 'getUpdates', { allowed_updates: ['message', 'my_chat_member'] });
  if (!up.ok) { ui.alert('Telegram не ответил: ' + (up.description || '')); return; }
  var chats = getChats_();
  var added = [];
  (up.result || []).forEach(function (u) {
    var m = u.message || u.my_chat_member;
    if (!m || !m.chat) return;
    var id = String(m.chat.id);
    if (chats.some(function (c) { return c.id === id; })) return;
    var name = m.chat.title || [m.chat.first_name, m.chat.last_name].filter(String).join(' ') || m.chat.username || id;
    chats.push({ id: id, name: name });
    added.push(name);
  });
  props_().setProperty('CHAT_IDS', JSON.stringify(chats));
  added.forEach(function (name) {
    var c = chats.filter(function (x) { return x.name === name; })[0];
    tg_(token, 'sendMessage', { chat_id: c.id, text: 'Готово. Заявки с сайта будут приходить сюда.' });
  });
  if (added.length) ui.alert('Добавлены: ' + added.join(', ') + '.\n\nВсего получателей: ' + chats.length + '.');
  else ui.alert('Новых получателей не нашлось.\n\nНапишите боту /start с нужного аккаунта и повторите. Если писали больше суток назад, напишите еще раз.');
}

function sendTest() {
  var res = handle_({ _title: 'Тестовая заявка', _order: 'Имя|Телефон|Комментарий', 'Имя': 'Тест', 'Телефон': '+7 700 000 00 00', 'Комментарий': 'Проверка связи. Если это видно, все работает.' });
  SpreadsheetApp.getUi().alert(res.ok ? 'Отправлено. Проверьте Telegram и таблицу заявок (меню → «Открыть таблицу заявок»).' : 'Не получилось: ' + res.error);
}

function showRecipients() {
  var chats = getChats_();
  SpreadsheetApp.getUi().alert(chats.length ? 'Заявки получают:\n' + chats.map(function (c) { return '• ' + c.name; }).join('\n') : 'Получателей пока нет.');
}

function clearRecipients() {
  props_().deleteProperty('CHAT_IDS');
  SpreadsheetApp.getUi().alert('Список получателей очищен. Добавьте новых через пункт 2.');
}

/* ---------- Прием заявок с сайта ---------- */

function doPost(e) {
  var res;
  try { res = handle_((e && e.parameter) || {}); }
  catch (err) { res = { ok: false, error: String(err) }; }
  return ContentService.createTextOutput(JSON.stringify(res)).setMimeType(ContentService.MimeType.JSON);
}

function doGet() {
  return ContentService.createTextOutput('Скрипт заявок работает. Адрес этой страницы вставьте в config.js сайта (formUrl).');
}

function handle_(p) {
  if (p.website) return { ok: true }; // ловушка для спам-ботов: настоящие люди это поле не видят
  if (!underLimit_()) return { ok: false, error: 'Слишком много заявок, попробуйте позже' };

  var title = clip_(p._title || 'Заявка с сайта', 120);
  var order = String(p._order || '').split('|').filter(String);
  Object.keys(p).forEach(function (k) { if (k.charAt(0) !== '_' && k !== 'website' && order.indexOf(k) < 0) order.push(k); });
  var pairs = order.filter(function (k) { return p[k] != null && String(p[k]).trim() !== ''; })
    .slice(0, 20)
    .map(function (k) { return [clip_(k, 60), clip_(p[k], 1000)]; });

  var saved = save_(title, pairs, p._site);
  var token = props_().getProperty('BOT_TOKEN');
  var chats = getChats_();
  var sent = 0;
  if (token && chats.length) {
    var text = '<b>' + esc_(title) + '</b>\n' + pairs.map(function (x) { return '<b>' + esc_(x[0]) + ':</b> ' + esc_(x[1]); }).join('\n');
    chats.forEach(function (c) {
      var r = tg_(token, 'sendMessage', { chat_id: c.id, text: text, parse_mode: 'HTML', disable_web_page_preview: true });
      if (r.ok) sent++;
    });
  }
  if (sent || saved) return { ok: true };
  return { ok: false, error: token ? 'Нет получателей' : 'Бот не подключен' };
}

/* ---------- Вспомогательное ---------- */

function leadsSheet_() {
  var id = props_().getProperty('LEADS_ID');
  var ss = null;
  if (id) { try { ss = SpreadsheetApp.openById(id); } catch (e) { ss = null; } }
  if (!ss) {
    var main = SpreadsheetApp.getActiveSpreadsheet();
    ss = SpreadsheetApp.create(LEADS_NAME + (main ? ' (' + main.getName() + ')' : ''));
    if (main) ss.setSpreadsheetTimeZone(main.getSpreadsheetTimeZone());
    props_().setProperty('LEADS_ID', ss.getId());
  }
  var sh = ss.getSheets()[0];
  if (sh.getLastRow() === 0) {
    sh.appendRow(['Когда', 'Что', 'Заявка', 'Страница']);
    sh.setFrozenRows(1);
    sh.getRange('A1:D1').setFontWeight('bold');
    sh.setColumnWidth(3, 420);
  }
  return sh;
}

function showLeads() {
  var sh = leadsSheet_();
  SpreadsheetApp.getUi().alert('Таблица заявок (закрытая, видна только вам):\n' + sh.getParent().getUrl());
}

function save_(title, pairs, site) {
  try {
    var sh = leadsSheet_();
    var tz = sh.getParent().getSpreadsheetTimeZone();
    sh.appendRow([
      Utilities.formatDate(new Date(), tz, 'dd.MM.yyyy HH:mm'),
      title,
      pairs.map(function (x) { return x[0] + ': ' + x[1]; }).join('\n'),
      site || ''
    ].map(safeCell_));
    return true;
  } catch (err) { console.warn(err); return false; }
}

function underLimit_() {
  var cache = CacheService.getScriptCache();
  var n = Number(cache.get('count') || 0) + 1;
  cache.put('count', String(n), 600);
  return n <= LIMIT_PER_10_MIN;
}

function tg_(token, method, body) {
  var r = UrlFetchApp.fetch('https://api.telegram.org/bot' + token + '/' + method, {
    method: 'post', contentType: 'application/json', payload: JSON.stringify(body), muteHttpExceptions: true
  });
  try { return JSON.parse(r.getContentText()); } catch (e) { return { ok: false, description: r.getContentText() }; }
}

function props_() { return PropertiesService.getScriptProperties(); }
function getChats_() { try { return JSON.parse(props_().getProperty('CHAT_IDS') || '[]'); } catch (e) { return []; } }
function clip_(s, n) { s = String(s == null ? '' : s).trim(); return s.length > n ? s.slice(0, n) + '…' : s; }
function esc_(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
// Текст, начинающийся с = + - @, таблица приняла бы за формулу. Добавляем апостроф
function safeCell_(v) { v = String(v); return /^[=+\-@]/.test(v) ? "'" + v : v; }
