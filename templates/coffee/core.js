/* Общее ядро шаблонов S.N.T.F 404. Файл одинаковый во всех папках шаблонов, под клиента его не меняют.
   Что делает:
   1. Берет данные из Google Таблицы (ID в config.js). Нет ID или таблица не ответила: берет data.js.
      Открыли файл с диска или добавили ?check к адресу: внизу плашка, подключена ли таблица.
   2. Выводит списки, цены и настройки в разметку по атрибутам data-* (шпаргалка в ИНСТРУКЦИЯ.md).
   3. Переключает язык РУС / ҚАЗ: тексты страницы из data-kk, тексты таблицы из столбцов *_kk.
   4. Отправляет формы в Telegram через Google Apps Script (адрес в config.js). Без адреса показывает демо.
   Порядок подключения: config.js, data.js, свой скрипт шаблона (если есть), core.js. Все с defer. */
(() => {
  'use strict';
  const d = document, root = d.documentElement;
  const $ = (s, c = d) => c.querySelector(s), $$ = (s, c = d) => [...c.querySelectorAll(s)];
  const C = Object.assign({ sheetId: '', formUrl: '', demo: true, demoTab: '', backUrl: '', currency: '₸', langs: ['ru', 'kk'] }, window.SITE_CONFIG || {});
  const FALLBACK = window.SITE_DATA || {};
  const store = {
    get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { } }
  };

  // Служебные фразы ядра на двух языках
  const MSG = {
    ru: {
      sending: 'Отправляем…', sent: 'Заявка отправлена. Мы свяжемся с вами.',
      fail: 'Не получилось отправить. Позвоните нам: ', failNoPhone: 'Не получилось отправить. Попробуйте еще раз через минуту.',
      demoSent: 'Это демо, заявка никуда не ушла. Владельцу в Telegram пришло бы такое сообщение:',
      bar: 'Шаблон сайта. Бренд вымышлен, данные из демо-таблицы.', back: 'Назад в портфолио',
      table: 'Открыть таблицу', tableHead: 'Таблица владельца', tableNote: 'У владельца такая же Google Таблица. Поменяйте цену или скройте позицию, и сайт сразу обновится.',
      close: 'Закрыть', reset: 'Вернуть как было', show: 'показывать', yes: 'да', no: 'нет', bot: 'Бот заявок', lang: 'Язык'
    },
    kk: {
      sending: 'Жіберілуде…', sent: 'Өтінім жіберілді. Біз сізбен хабарласамыз.',
      fail: 'Жіберу мүмкін болмады. Бізге қоңырау шалыңыз: ', failNoPhone: 'Жіберу мүмкін болмады. Бір минуттан кейін қайталап көріңіз.',
      demoSent: 'Бұл демо, өтінім ешқайда жіберілмеді. Иесінің Telegram-ына мынадай хабар келер еді:',
      bar: 'Сайт үлгісі. Бренд ойдан шығарылған, деректер демо-кестеден.', back: 'Портфолиоға оралу',
      table: 'Кестені ашу', tableHead: 'Иесінің кестесі', tableNote: 'Иесінде дәл осындай Google кестесі бар. Бағаны өзгертіңіз немесе позицияны жасырыңыз, сайт бірден жаңарады.',
      close: 'Жабу', reset: 'Бастапқы күйге қайтару', show: 'көрсету', yes: 'иә', no: 'жоқ', bot: 'Өтінім боты', lang: 'Тіл'
    }
  };

  const S = window.SITE = { config: C, data: {}, lang: C.langs[0], get, field, price, render: () => render() };
  const t = k => (MSG[S.lang] || MSG.ru)[k];

  /* ---------- Язык ---------- */
  S.lang = (() => {
    const q = new URLSearchParams(location.search).get('lang');
    if (C.langs.includes(q)) return q;
    const saved = store.get('site-lang');
    return C.langs.includes(saved) ? saved : C.langs[0];
  })();

  // Тексты страницы: оригинал (русский) в разметке, перевод в data-kk / data-kk-ph / data-kk-label
  function translate(scope = d) {
    const kk = S.lang === 'kk';
    $$('[data-kk]', scope).forEach(el => {
      if (el.dataset.ru === undefined) el.dataset.ru = el.innerHTML;
      el.innerHTML = kk ? el.dataset.kk : el.dataset.ru;
    });
    $$('[data-kk-ph]', scope).forEach(el => {
      if (el.dataset.ruPh === undefined) el.dataset.ruPh = el.placeholder;
      el.placeholder = kk ? el.dataset.kkPh : el.dataset.ruPh;
    });
    $$('[data-kk-label]', scope).forEach(el => {
      if (el.dataset.ruLabel === undefined) el.dataset.ruLabel = el.getAttribute('aria-label') || '';
      el.setAttribute('aria-label', kk ? el.dataset.kkLabel : el.dataset.ruLabel);
    });
  }

  function setLang(l) {
    if (!C.langs.includes(l)) return;
    S.lang = l; store.set('site-lang', l);
    root.lang = l === 'kk' ? 'kk' : 'ru';
    $$('[data-lang]').forEach(b => b.setAttribute('aria-pressed', b.dataset.lang === l));
    translate(); render();
  }

  /* ---------- Данные ---------- */
  const isHidden = r => /^(нет|no|0|false|скрыть|жоқ)$/i.test(String(r['показывать'] || '').trim());

  // Значение поля с учетом языка: «название_kk», если заполнено, иначе «название»
  function field(row, f) {
    if (!row) return '';
    if (S.lang !== 'ru') { const v = row[f + '_' + S.lang]; if (v != null && String(v).trim() !== '') return String(v).trim(); }
    return row[f] == null ? '' : String(row[f]).trim();
  }

  // Настройка из листа «Настройки»: столбцы ключ | значение | значение_kk
  function get(key) {
    const row = (S.data['Настройки'] || []).find(r => String(r['ключ'] || '').trim().toLowerCase() === key.toLowerCase());
    return row ? field(row, 'значение') : '';
  }

  // 750 → «750 ₸», «от 5000» → «от 5 000 ₸», «бесплатно» → как есть
  function price(v) {
    let s = String(v == null ? '' : v).trim();
    if (!s || !/\d/.test(s)) return s;
    s = s.replace(/\d[\d\s ]*\d|\d/g, m => Number(m.replace(/\D/g, '')).toLocaleString('ru-RU'))
      .replace(/(\d)\s*-\s*(\d)/g, '$1–$2');
    return /[₸$€₽]|тг|тенге|теңге/i.test(s) ? s : s + ' ' + C.currency;
  }

  function parseCSV(text) {
    const rows = []; let row = [], cell = '', q = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (q) {
        if (ch === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; }
        else cell += ch;
      } else if (ch === '"') q = true;
      else if (ch === ',') { row.push(cell); cell = ''; }
      else if (ch === '\n' || ch === '\r') {
        if (ch === '\r' && text[i + 1] === '\n') i++;
        row.push(cell); rows.push(row); row = []; cell = '';
      } else cell += ch;
    }
    if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
    return rows;
  }

  function toObjects(rows) {
    if (!rows.length) return [];
    const head = rows[0].map(h => h.trim().toLowerCase());
    return rows.slice(1)
      .filter(r => r.some(c => c.trim() !== ''))
      .map(r => Object.fromEntries(head.map((h, i) => [h, (r[i] || '').trim()])));
  }

  const gviz = (tab, tqx) => `https://docs.google.com/spreadsheets/d/${encodeURIComponent(C.sheetId)}/gviz/tq?tqx=${tqx}&headers=1&sheet=${encodeURIComponent(tab)}&t=${Date.now()}`;
  const CLOSED = 'таблица закрыта или ID неверный. Проверьте ID в config.js и доступ «Все, у кого есть ссылка: читатель»';
  const WRONG_TAB = 'нет листа';

  // Если листа с таким именем нет, Google отдает первый лист. Проверяем, что столбцы те
  function checkTab(tab, rows) {
    const need = tab === 'Настройки' ? ['ключ'] : ['название', 'имя'];
    if (rows.length && !need.some(n => n in rows[0])) throw new Error(`${WRONG_TAB} «${tab}» или в нем нет столбца «${need.join('» или «')}»`);
    return rows;
  }

  // Способ 1: CSV через fetch
  async function csvTab(tab) {
    const ctrl = new AbortController(), timer = setTimeout(() => ctrl.abort(), 8000);
    try {
      const res = await fetch(gviz(tab, 'out:csv'), { signal: ctrl.signal, cache: 'no-store' });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const text = await res.text();
      if (/^\s*</.test(text)) throw new Error(CLOSED);
      return toObjects(parseCSV(text));
    } catch (e) {
      throw new Error(e.name === 'AbortError' ? 'Google не ответил за 8 секунд' : e.message === 'Failed to fetch' || e.name === 'TypeError' ? 'браузер не пустил запрос к Google' : e.message);
    } finally { clearTimeout(timer); }
  }

  // Способ 2, запасной: тот же лист через <script> (JSONP). Работает, когда браузер не пускает fetch к Google:
  // страница открыта с диска, строгая защита от слежки, некоторые браузеры и расширения
  let cbN = 0;
  function scriptTab(tab) {
    return new Promise((resolve, reject) => {
      const name = '__siteSheet' + (++cbN) + '_' + Date.now(), s = d.createElement('script');
      let over = false;
      const done = (err, rows) => {
        if (over) return; over = true;
        clearTimeout(timer); try { delete window[name]; } catch { window[name] = undefined; } s.parentNode && s.parentNode.removeChild(s);
        err ? reject(err) : resolve(rows);
      };
      const timer = setTimeout(() => done(new Error('Google не ответил за 8 секунд')), 8000);
      const val = c => !c ? '' : typeof c.v === 'string' ? c.v : c.v == null ? String(c.f || '')
        : typeof c.v === 'number' || typeof c.v === 'boolean' ? String(c.v) : String(c.f || c.v);
      window[name] = res => {
        if (!res || res.status === 'error' || !res.table) {
          const er = res && res.errors && res.errors[0];
          return done(new Error('Google вернул ошибку: ' + ((er && (er.detailed_message || er.message)) || 'без описания')));
        }
        const head = res.table.cols.map(c => String(c.label || '').trim().toLowerCase());
        done(null, res.table.rows
          .map(r => Object.fromEntries(head.map((h, i) => [h, val((r.c || [])[i]).trim()])))
          .filter(o => Object.values(o).some(v => v !== '')));
      };
      // Скрипт загрузился, а ответа нет: Google прислал страницу входа вместо данных
      s.onload = () => setTimeout(() => done(new Error(CLOSED)), 50);
      s.onerror = () => done(new Error('не удалось загрузить данные Google: ' + CLOSED + ', или нет интернета'));
      s.src = gviz(tab, encodeURIComponent('out:json;responseHandler:' + name));
      d.head.appendChild(s);
    });
  }

  // Что получилось с каждым листом: для плашки проверки
  const diag = {};
  async function fetchTab(tab) {
    let first;
    try {
      const rows = checkTab(tab, await csvTab(tab));
      diag[tab] = { ok: true, n: rows.length, via: 'fetch' };
      return rows;
    } catch (e) { first = e; }
    if (first.message.startsWith(WRONG_TAB)) { diag[tab] = { ok: false, err: first.message }; throw first; }
    try {
      const rows = checkTab(tab, await scriptTab(tab));
      diag[tab] = { ok: true, n: rows.length, via: 'script', note: first.message };
      return rows;
    } catch (e) {
      diag[tab] = { ok: false, err: e.message, first: first.message };
      throw e;
    }
  }

  // Плашка «таблица подключена / не загрузилась». Видна только владельцу:
  // при открытии файла с диска или с ?check в адресе. Посетители сайта ее не видят.
  function statusBadge(tabs) {
    if (!(location.protocol === 'file:' || /[?&]check(=|&|$)/.test(location.search))) return;
    let box = $('.sheet-status');
    if (!box) { box = d.createElement('div'); box.className = 'sheet-status'; box.setAttribute('role', 'status'); d.body.appendChild(box); }
    const time = new Date().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    const ok = !!C.sheetId && tabs.every(tb => diag[tb] && diag[tb].ok);
    const head = !C.sheetId ? 'Таблица не подключена' : ok ? 'Таблица подключена' : 'Таблица не загрузилась';
    const lines = !C.sheetId ? ['В config.js пустой sheetId. Цены и тексты берутся из data.js.']
      : tabs.filter(tb => diag[tb] && diag[tb].ok).map(tb => `✓ ${esc(tb)}: строк ${diag[tb].n}${diag[tb].via === 'script' ? ' (запасной способ)' : ''}`);
    // Одинаковые ошибки разных листов пишем одной строкой
    const fails = {};
    if (C.sheetId) tabs.filter(tb => !(diag[tb] && diag[tb].ok)).forEach(tb => {
      const g = diag[tb] || { err: 'нет ответа' };
      const why = g.err + (g.first && g.first !== g.err ? ` (первый способ: ${g.first})` : '');
      (fails[why] = fails[why] || []).push(tb);
    });
    Object.entries(fails).forEach(([why, list]) => lines.push(`✗ ${esc(list.join(', '))}: ${esc(why)}`));
    if (C.sheetId && !ok) lines.push('Листы с ✗ сейчас показаны из data.js или из прошлой загрузки.');
    box.classList.toggle('is-bad', !ok);
    box.innerHTML = `<div class="ss-head"><b>${head}</b><span>${time}</span><button type="button" aria-label="Закрыть">×</button></div><p>${lines.join('<br>')}</p><p class="ss-note">Эту плашку видите только вы: она появляется, когда сайт открыт с диска или с ?check в адресе.</p>`;
    $('button', box).onclick = () => { box.hidden = true; };
  }

  function tabsInPage() {
    const set = new Set(['Настройки']);
    $$('[data-list],[data-options]').forEach(el => set.add(el.dataset.list || el.dataset.options));
    if (C.demoTab) set.add(C.demoTab);
    return [...set];
  }

  async function load() {
    const tabs = tabsInPage();
    if (!C.sheetId) { S.data = structuredClone(FALLBACK); S.source = 'demo'; render(); statusBadge(tabs); return; }
    const key = 'site-cache:' + C.sheetId;
    const cached = store.get(key);
    if (cached && cached.data) { S.data = cached.data; S.source = 'cache'; render(); }
    else root.classList.add('is-loading');
    const got = await Promise.allSettled(tabs.map(fetchTab));
    const data = {};
    got.forEach((g, i) => {
      const tab = tabs[i];
      if (g.status === 'fulfilled') data[tab] = g.value;
      else {
        console.warn('[сайт] Лист «' + tab + '»: ' + (g.reason && g.reason.message));
        data[tab] = (cached && cached.data && cached.data[tab]) || FALLBACK[tab] || [];
      }
    });
    if (got.some(g => g.status === 'fulfilled')) store.set(key, { t: Date.now(), data });
    S.data = data; S.source = 'sheet';
    root.classList.remove('is-loading');
    render();
    statusBadge(tabs);
  }

  /* ---------- Вывод ---------- */
  const filters = {
    tel: v => '+' + v.replace(/\D/g, '').replace(/^8(?=\d{10}$)/, '7'),
    digits: v => v.replace(/\D/g, '').replace(/^8(?=\d{10}$)/, '7'),
    tg: v => v.replace(/^https?:\/\/t\.me\//, '').replace(/^@/, ''),
    url: v => encodeURIComponent(v)
  };

  // «tel:{телефон|tel}» → «tel:+77011234567». Пустое значение: null
  function fill(tpl) {
    let empty = false;
    const out = tpl.replace(/\{([^}|]+)(?:\|(\w+))?\}/g, (_, k, f) => {
      const v = get(k.trim());
      if (!v) empty = true;
      return f && filters[f] ? filters[f](v) : v;
    });
    return empty ? null : out;
  }

  function renderSettings() {
    $$('[data-set]').forEach(el => {
      const v = get(el.dataset.set);
      if (v) el.textContent = v;
      if (el.hasAttribute('data-hide-empty')) el.hidden = !v;
    });
    $$('[data-if]').forEach(el => { el.hidden = !get(el.dataset.if); });
    // Фото из настроек: пусто = остается рисунок-заглушка
    $$('img[data-set-img]').forEach(img => {
      const v = get(img.dataset.setImg), box = img.closest('[data-photo]');
      if (v) { if (img.getAttribute('src') !== v) img.src = v; img.hidden = false; } else img.hidden = true;
      if (box) box.classList.toggle('has-photo', !!v);
    });
    $$('[data-href]').forEach(el => {
      const v = fill(el.dataset.href);
      if (v) { el.href = v; el.hidden = false; } else el.hidden = true;
    });
  }

  // Строки листа с учетом «показывать» и фильтра data-where="категория=Кофе"
  function rowsOf(el) {
    const tab = el.dataset.list || el.dataset.options;
    let rows = (S.data[tab] || []).filter(r => !isHidden(r));
    const w = el.dataset.where;
    if (w) {
      const [k, v] = w.split('=').map(s => s.trim());
      rows = rows.filter(r => String(r[k] || '').trim().toLowerCase() === v.toLowerCase());
    }
    return rows;
  }

  function groupRows(rows, by) {
    const map = new Map();
    rows.forEach(r => { const k = String(r[by] || '').trim(); if (!map.has(k)) map.set(k, []); map.get(k).push(r); });
    return [...map].map(([key, items]) => ({ key, items, label: field(items[0], by) || key }));
  }

  // Заполнение клона шаблона данными строки
  function paint(node, row, extra = {}) {
    const els = [...(node.matches && node.matches('[data-f]') ? [node] : []), ...$$('[data-f]', node)];
    els.forEach(el => {
      const f = el.dataset.f;
      let v = f in extra ? extra[f] : field(row, f);
      if (f === 'цена' || el.hasAttribute('data-price')) v = price(v);
      el.textContent = v;
      if (!v) el.hidden = true;
    });
    $$('[data-img]', node).forEach(img => {
      const v = field(row, img.dataset.img);
      const box = img.closest('[data-photo]');
      if (v) { img.src = v; img.alt = img.alt || field(row, 'название') || field(row, 'имя'); if (box) box.classList.add('has-photo'); }
      else img.hidden = true;
    });
    $$('[data-attr]', node).forEach(el => {
      el.dataset.attr.split(';').forEach(p => { const [a, f] = p.split(':').map(s => s.trim()); if (a && f) el.setAttribute(a, row[f] || ''); });
    });
    translate(node);
  }

  function renderList(el) {
    if (!el._t) el._t = { item: $('template[data-tpl="item"]', el), group: $('template[data-tpl="group"]', el) };
    [...el.children].forEach(c => { if (c.tagName !== 'TEMPLATE') c.remove(); });
    const rows = rowsOf(el), by = el.dataset.group;
    const make = (row, i) => { const n = el._t.item.content.firstElementChild.cloneNode(true); n.style.setProperty('--i', i); paint(n, row); return n; };
    if (by && el._t.group) {
      groupRows(rows, by).forEach((g, gi) => {
        const gn = el._t.group.content.firstElementChild.cloneNode(true);
        gn.style.setProperty('--i', gi);
        paint(gn, g.items[0], { [by]: g.label });
        gn.dataset.key = g.key; gn.dataset.label = g.label;
        const box = $('[data-items]', gn) || gn;
        g.items.forEach((r, i) => box.append(make(r, i)));
        el.append(gn);
      });
    } else rows.forEach((r, i) => el.append(make(r, i)));
    el.dataset.count = rows.length;
  }

  function renderOptions(sel) {
    const keep = sel.value;
    [...sel.querySelectorAll('option:not([data-keep]),optgroup')].forEach(o => o.remove());
    const rows = rowsOf(sel), by = sel.dataset.group, withPrice = sel.hasAttribute('data-with-price');
    const opt = r => {
      const o = d.createElement('option');
      o.value = r['название'] || r['имя'] || '';
      o.textContent = (field(r, 'название') || field(r, 'имя')) + (withPrice && r['цена'] ? ', ' + price(field(r, 'цена')) : '');
      return o;
    };
    if (by) groupRows(rows, by).forEach(g => {
      const og = d.createElement('optgroup'); og.label = g.label;
      g.items.forEach(r => og.append(opt(r))); sel.append(og);
    });
    else rows.forEach(r => sel.append(opt(r)));
    if ([...sel.options].some(o => o.value === keep)) sel.value = keep;
  }

  // Вкладки по категориям: <div data-tabs="id-списка"></div>, у списка data-group.
  // Новая категория в таблице = новая вкладка. Показать категорию из своего кода: SITE.showGroup('id', 'Кофе')
  function renderTabs() {
    $$('[data-tabs]').forEach(bar => {
      const list = d.getElementById(bar.dataset.tabs);
      if (!list) return;
      const groups = [...list.children].filter(c => c.dataset && c.dataset.key !== undefined);
      let cur = list.dataset.active;
      if (!groups.some(g => g.dataset.key === cur)) cur = groups.length ? groups[0].dataset.key : '';
      list.dataset.active = cur;
      bar.setAttribute('role', 'tablist');
      bar.innerHTML = '';
      groups.forEach((g, i) => {
        const b = d.createElement('button'), on = g.dataset.key === cur;
        b.type = 'button'; b.setAttribute('role', 'tab'); b.id = `${list.id}-tab-${i}`;
        b.textContent = g.dataset.label;
        g.id = `${list.id}-panel-${i}`; g.setAttribute('role', 'tabpanel'); g.setAttribute('aria-labelledby', b.id); g.tabIndex = 0;
        b.setAttribute('aria-controls', g.id); b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1;
        g.hidden = !on;
        b.onclick = () => showGroup(list.id, g.dataset.key);
        b.onkeydown = e => {
          const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
          if (!step) return;
          e.preventDefault();
          showGroup(list.id, groups[(i + step + groups.length) % groups.length].dataset.key);
          $('[aria-selected="true"]', bar).focus();
        };
        bar.append(b);
      });
    });
  }
  function showGroup(id, key) {
    const list = d.getElementById(id);
    if (!list) return;
    list.dataset.active = key; renderTabs();
    d.dispatchEvent(new CustomEvent('site:tab', { detail: { list: id, key } }));
  }
  S.showGroup = showGroup;

  function renderData() {
    renderSettings();
    $$('[data-list]').forEach(renderList);
    $$('select[data-options]').forEach(renderOptions);
    renderTabs();
    d.dispatchEvent(new CustomEvent('site:render', { detail: S }));
  }

  function render() {
    renderData();
    if (sheet && sheet.open) drawSheet();
  }

  /* ---------- Формы → Telegram ---------- */
  function phoneMask(inp) {
    inp.addEventListener('input', () => {
      let n = inp.value.replace(/\D/g, '');
      if (!n) { inp.value = ''; return; }
      if (n[0] === '8') n = '7' + n.slice(1);
      if (n[0] !== '7') n = '7' + n;
      n = n.slice(0, 11);
      const p = [n.slice(1, 4), n.slice(4, 7), n.slice(7, 9), n.slice(9, 11)].filter(Boolean);
      inp.value = '+7 ' + p.join(' ');
    });
  }

  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  function preview(title, pairs) {
    const box = d.createElement('div');
    box.className = 'tg';
    box.innerHTML = `<p class="tg-note">${esc(t('demoSent'))}</p><div class="tg-chat"><span class="tg-from">${esc(t('bot'))}</span><div class="tg-msg"><b>${esc(title)}</b>${pairs.map(([k, v]) => `<br>${esc(k)}: ${esc(v)}`).join('')}<span class="tg-time">${new Date().toTimeString().slice(0, 5)}</span></div></div>`;
    return box;
  }

  function setupForm(f) {
    const started = Date.now();
    $$('input[type=tel]', f).forEach(phoneMask);
    const status = $('[data-status]', f), btn = $('[type=submit]', f);
    f.addEventListener('submit', async e => {
      e.preventDefault();
      if (!f.checkValidity()) { f.reportValidity(); return; }
      const hp = f.elements.website;
      if ((hp && hp.value) || Date.now() - started < 2500) { done(); return; } // ловушка для ботов
      const title = f.dataset.form || 'Заявка с сайта';
      const pairs = [];
      for (const el of f.elements) {
        if (!el.name || el.name === 'website' || el.disabled) continue;
        if ((el.type === 'checkbox' || el.type === 'radio') && !el.checked) continue;
        let v = String(el.value || '').trim();
        if (!v) continue;
        if (el.type === 'date') { const [y, m, dd] = v.split('-'); v = `${dd}.${m}.${y}`; }
        pairs.push([el.name, v.slice(0, 1000)]);
      }
      if (S.lang !== 'ru') pairs.push([MSG.ru.lang, 'қазақша']);
      const old = f.querySelector('.tg'); if (old) old.remove();
      if (!C.formUrl) { status.textContent = ''; f.append(preview(title, pairs)); f.querySelector('.tg').scrollIntoView({ block: 'nearest', behavior: 'smooth' }); return; }
      const body = new URLSearchParams();
      body.append('_title', title); body.append('_order', pairs.map(p => p[0]).join('|')); body.append('_site', location.host + location.pathname);
      pairs.forEach(([k, v]) => body.append(k, v));
      btn.disabled = true; const label = btn.innerHTML; btn.textContent = t('sending'); status.className = '';
      try {
        const res = await fetch(C.formUrl, { method: 'POST', body });
        const j = await res.json();
        if (!j.ok) throw new Error(j.error || 'not ok');
        done();
      } catch (err) {
        console.warn('[сайт] Заявка не ушла:', err);
        const ph = get('телефон');
        status.className = 'is-error';
        status.innerHTML = ph ? esc(t('fail')) + `<a href="tel:${filters.tel(ph)}">${esc(ph)}</a>` : esc(t('failNoPhone'));
      } finally { btn.disabled = false; btn.innerHTML = label; }
    });
    function done() { f.reset(); status.className = 'is-ok'; status.textContent = t('sent'); d.dispatchEvent(new CustomEvent('site:sent', { detail: f })); }
  }

  /* ---------- Демо: плашка и «таблица владельца» ---------- */
  let sheet = null;
  function demoBar() {
    const bar = d.createElement('div');
    bar.className = 'demo-bar';
    bar.innerHTML = `<span data-bar></span>${C.backUrl ? `<a href="${esc(C.backUrl)}" data-back></a>` : ''}`;
    d.body.prepend(bar);
    if (C.demoTab) {
      const b = d.createElement('button');
      b.type = 'button'; b.className = 'sheet-btn'; b.setAttribute('aria-haspopup', 'dialog');
      b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M3 14h18M9 4v16"/></svg><span></span>';
      b.onclick = openSheet;
      d.body.append(b);
      sheet = d.createElement('dialog');
      sheet.className = 'sheet';
      d.body.append(sheet);
      sheet.setAttribute('aria-label', t('tableHead'));
      d.addEventListener('keydown', e => { if (e.key === 'Escape' && sheet.open) { sheet.close(); b.focus(); } });
    }
    const words = () => {
      $('[data-bar]', bar).textContent = t('bar');
      const back = $('[data-back]', bar); if (back) back.textContent = t('back');
      const sb = $('.sheet-btn span'); if (sb) sb.textContent = t('table');
    };
    words(); d.addEventListener('site:render', words);
  }

  // Панель сбоку, не перекрывает сайт: видно, как меняются цены
  function openSheet() { if (sheet.open) { sheet.close(); return; } drawSheet(); sheet.show(); const list = $('[data-list]'); if (innerWidth < 700 && list) list.scrollIntoView({ block: 'start' }); const f = sheet.querySelector('input'); if (f) f.focus(); }

  function drawSheet() {
    const rows = S.data[C.demoTab] || [];
    const cols = ['название', 'имя', 'цена', 'показывать'].filter(c => rows.some(r => c in r));
    sheet.innerHTML = `<div class="sheet-head"><h2>${esc(t('tableHead'))}: «${esc(C.demoTab)}»</h2><button type="button" class="sheet-x" data-close aria-label="${esc(t('close'))}">×</button></div><p>${esc(t('tableNote'))}</p><div class="sheet-scroll"><table><thead><tr><th></th>${cols.map(c => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${rows.map((r, i) => `<tr><td>${i + 2}</td>${cols.map(c => c === 'показывать' ? `<td><select data-r="${i}" data-c="${c}"><option>да</option><option${isHidden(r) ? ' selected' : ''}>нет</option></select></td>` : c === 'цена' || c === 'название' || c === 'имя' ? `<td><input data-r="${i}" data-c="${c}" value="${esc(r[c] || '')}" aria-label="${esc(c)}, ${esc(r['название'] || '')}"${c === 'цена' ? ' inputmode="numeric"' : ''}></td>` : `<td>${esc(r[c] || '')}</td>`).join('')}</tr>`).join('')}</tbody></table></div><button type="button" class="sheet-reset" data-reset>${esc(t('reset'))}</button>`;
    $('[data-close]', sheet).onclick = () => sheet.close();
    $('[data-reset]', sheet).onclick = () => { S.data = structuredClone(FALLBACK); render(); };
    $$('[data-r]', sheet).forEach(inp => inp.addEventListener(inp.tagName === 'SELECT' ? 'change' : 'input', () => {
      const r = S.data[C.demoTab][+inp.dataset.r];
      r[inp.dataset.c] = inp.value;
      delete r[inp.dataset.c + '_kk'];
      renderData();
    }));
  }

  /* ---------- Старт ---------- */
  if (C.demo) demoBar();
  $$('[data-lang]').forEach(b => b.addEventListener('click', () => setLang(b.dataset.lang)));
  $$('form[data-form]').forEach(setupForm);
  root.lang = S.lang === 'kk' ? 'kk' : 'ru';
  $$('[data-lang]').forEach(b => b.setAttribute('aria-pressed', b.dataset.lang === S.lang));
  translate();
  load().catch(err => { console.warn('[сайт]', err); S.data = structuredClone(FALLBACK); render(); });
})();
