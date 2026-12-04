/* DARINERO – Клиенти, сделки и поръчки */
(() => {
'use strict';

// ---------- helpers ----------
const $ = (s, r = document) => r.querySelector(s);
const el = (tag, attrs = {}, ...children) => {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'class') n.className = v;
    else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else if (k === 'value') n.value = v;
    else n.setAttribute(k, v === true ? '' : v);
  }
  for (const c of children.flat(Infinity)) if (c !== null && c !== undefined && c !== false) n.append(c.nodeType ? c : document.createTextNode(String(c)));
  return n;
};
const put = (node, ...c) => node.replaceChildren(...c.flat(Infinity).filter(x => x !== null && x !== undefined && x !== false));
const clone = o => JSON.parse(JSON.stringify(o));
const num = v => {
  if (v === '' || v === null || v === undefined) return null;
  if (typeof v === 'number') return isFinite(v) ? v : null;
  const n = parseFloat(String(v).replace(/\s/g, '').replace(',', '.'));
  return isFinite(n) ? n : null;
};
const nf2 = new Intl.NumberFormat('bg-BG', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const nf0 = new Intl.NumberFormat('bg-BG', { maximumFractionDigits: 0 });
const money = v => (v === null || v === undefined || !isFinite(v)) ? '—' : nf2.format(v) + ' €';
const money0 = v => (v === null || v === undefined || !isFinite(v)) ? '—' : nf0.format(Math.round(v)) + ' €';
const pct = v => (v === null || !isFinite(v)) ? '—' : nf0.format(Math.round(v * 10) / 10) + ' %';
const pad = n => String(n).padStart(2, '0');
const todayISO = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const isISO = s => /^\d{4}-\d{2}-\d{2}$/.test(String(s || ''));
const fmtDate = s => isISO(s) ? `${s.slice(8, 10)}.${s.slice(5, 7)}.${s.slice(0, 4)}` : (s || '');
const daysFrom = s => isISO(s) ? Math.round((new Date(s + 'T00:00:00') - new Date(todayISO() + 'T00:00:00')) / 86400000) : null;
const norm = s => String(s || '').toLowerCase().replace(/[„“"'`]/g, '').replace(/\s+/g, ' ').trim();
const comps = n => n === 1 ? '1 компонент няма' : n + ' компонента нямат';
const MONTHS = ['Януари', 'Февруари', 'Март', 'Април', 'Май', 'Юни', 'Юли', 'Август', 'Септември', 'Октомври', 'Ноември', 'Декември'];

async function api(action, body, url = '/admin/crm-api.php') {
  const res = await fetch(url + '?action=' + encodeURIComponent(action), {
    method: 'POST', credentials: 'same-origin',
    headers: { 'X-CSRF': window.CSRF, 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}),
  });
  const json = await res.json().catch(() => ({ ok: false, error: 'Неочакван отговор от сървъра.' }));
  if (json.relogin) toast('Сесията е изтекла. Презаредете страницата и влезте отново.');
  if (!json.ok) { const e = new Error(json.error || 'Грешка'); e.data = json; throw e; }
  return json;
}
function toast(msg, kind = 'error') {
  const b = el('div', { class: 'toast ' + kind }, msg);
  document.body.append(b);
  setTimeout(() => b.remove(), kind === 'error' ? 7000 : 2800);
}

// ---------- constants ----------
const STAGES = ['Ново запитване', 'Оферта изпратена', 'Преговори', 'Спечелена', 'Загубена'];
const OPEN_STAGES = ['Ново запитване', 'Оферта изпратена', 'Преговори'];
const P_STATUSES = ['Чака аванс', 'В подготовка', 'В производство', 'Готово за доставка', 'Доставено', 'Приключено', 'Отказана'];
const P_DONE = ['Приключено', 'Отказана'];
const P_SHIPPED = ['Доставено', 'Приключено'];
const C_TYPES = ['Prospect', 'Active', 'Repeat', 'Dormant'];
const C_TYPE_LABEL = { Prospect: 'Потенциален', Active: 'Активен', Repeat: 'Повторен', Dormant: 'Спящ' };
const POTENTIAL = ['High', 'Medium', 'Low'];
const POT_LABEL = { High: 'Висок', Medium: 'Среден', Low: 'Нисък' };
const COMP_STATUSES = ['', 'Предстои', 'Поръчано', 'Получено', 'На склад', 'Проблем'];
const CHECKS = [['logo', 'Лого получено'], ['brandbook', 'Brand book получен'], ['card', 'Картичка / таг одобрени'], ['visual', 'Визуализация одобрена'],
  ['sample', 'Мостра одобрена'], ['delivered', 'Доставено на клиента'], ['feedback', 'Обратна връзка след доставка'], ['photos', 'Разрешение за снимки']];
const SOURCES = ['Сайт', 'Сайт – продуктова страница', 'Стар клиент', 'Препоръка', 'Студен имейл', 'Meta реклама', 'Каталог', 'Телефон', 'Друго'];
const OCCASIONS = ['Коледа', '8 март', 'Баба Марта', 'Великден', '15 септември', 'Годишнина на фирмата', 'Годишнина на служител', 'Onboarding', 'Спортно събитие', 'Подаръци за партньори', 'Юбилей', 'Друго'];

// ---------- state ----------
let D = null, ME = null, USERS = [], INQ = [];
let route = { view: 'dashboard', id: '' };
let dirty = null; // { save: fn } when the open page has unsaved changes
const ui = { year: new Date().getFullYear(), month: 0, orderFilter: 'active', owner: '', q: '', clientType: '', showClosed: false, invMonth: '', invUnpaid: false, docKind: '', docClient: '', clientGroup: 'real' };
// реален клиент = има поне една поръчка (без отказаните); потенциален = проявил интерес, без поръчка
const realClientIds = () => new Set(D.projects.filter(p => p.status !== 'Отказана' && p.clientId).map(p => p.clientId));
const isRealClient = id => realClientIds().has(id);
const app = $('#app');

// ---------- права ----------
const SECTIONS = [['dashboard', 'Табло'], ['deals', 'Сделки'], ['orders', 'Поръчки'], ['purchases', 'За поръчване'], ['stock', 'Склад'], ['invoices', 'Фактури'], ['documents', 'Документи'], ['clients', 'Клиенти']];
const PERM = () => (ME && ME.perms) || { sections: {}, finance: false };
const lvl = s => (PERM().sections || {})[s] || 'none';
const canSee = s => lvl(s) !== 'none';
const canEdit = s => lvl(s) === 'edit';
const isAdmin = () => !!ME && ME.role === 'admin';
let FIN = true, RO = false, DLG_SEC = '';
const VIEW_SEC = { dashboard: 'dashboard', deals: 'deals', orders: 'orders', order: 'orders', purchases: 'purchases', stock: 'stock', invoices: 'invoices', documents: 'documents', clients: 'clients', client: 'clients', expenses: 'dashboard' };
function roify(root) {
  root.querySelectorAll('input, select, textarea').forEach(i => { if (!i.disabled && i.type !== 'search' && !i.closest('.tools, .period, .chips')) i.disabled = true; });
  root.querySelectorAll('button').forEach(b => { const t = (b.textContent || '').trim(); if (/^\+|^✕$|Изтрий|^Запази|Създай|^Поръчано$|^Получено$|^Качи$/.test(t) && !b.closest('.modal-head')) b.remove(); });
  root.querySelectorAll('[draggable="true"]').forEach(x => x.setAttribute('draggable', 'false'));
}
new MutationObserver(() => { if (RO) roify(app); }).observe(app, { childList: true, subtree: true });
const _showModal = HTMLDialogElement.prototype.showModal;
HTMLDialogElement.prototype.showModal = function () { _showModal.call(this); if (DLG_SEC && !canEdit(DLG_SEC)) roify(this); DLG_SEC = ''; };

const byId = (type, id) => (D[type] || []).find(r => r.id === id);
const clientName = id => (byId('clients', id) || {}).company || '—';
const owners = () => [...new Set([...USERS.map(u => u.name), ...D.projects.map(p => p.owner), ...D.deals.map(d => d.owner)].filter(Boolean))];

// ---------- money maths ----------
function calc(p) {
  const s = D.settings || {};
  const corpRate = (num(s.corpTax) ?? 10) / 100, divRate = (num(s.divTax) ?? 5) / 100;
  const revenue = (p.sales || []).reduce((a, l) => a + (num(l.qty) || 0) * (num(l.price) || 0), 0);
  let cost = 0, missing = 0;
  for (const k of p.components || []) {
    const u = num(k.unitCost);
    if (u === null) { if ((k.name || '').trim()) missing++; continue; }
    cost += (num(k.qty) || 0) * u;
  }
  const margin = revenue - cost;
  const corp = margin > 0 ? margin * corpRate : 0;
  const div = margin - corp > 0 ? (margin - corp) * divRate : 0;
  const net = margin - corp - div;
  const paid = (p.payments || []).filter(x => x.paid).reduce((a, x) => a + (num(x.amount) || 0), 0);
  const units = (p.sales || []).reduce((a, l) => a + (num(l.qty) || 0), 0);
  return { revenue, cost, missing, margin, marginPct: revenue ? margin / revenue * 100 : null, corp, div, net, paid, due: Math.max(0, revenue - paid), units, corpRate, divRate };
}
const pDate = p => p.orderDate || (p.createdAt ? new Date(p.createdAt).toISOString().slice(0, 10) : '');

// ---------- routing / chrome ----------
const NAV = [['dashboard', 'Табло'], ['deals', 'Сделки'], ['orders', 'Поръчки'], ['purchases', 'За поръчване'], ['invoices', 'Фактури'], ['documents', 'Документи'], ['clients', 'Клиенти'], ['settings', 'Настройки']];
function parseHash() {
  const [view, id] = decodeURIComponent(location.hash.slice(1)).split('/');
  route = { view: view || 'dashboard', id: id || '' };
}
function go(hash) { location.hash = hash; }
function renderNav() {
  const active = { order: 'orders', client: 'clients' }[route.view] || route.view;
  const items = [...SECTIONS.filter(([id]) => canSee(id)), ...((isAdmin() || PERM().finance) && canSee('dashboard') ? [['expenses', 'Разходи']] : []), ['settings', isAdmin() ? 'Настройки' : 'Профил']];
  $('#nav').replaceChildren(...items.map(([id, label]) => el('a', { href: '#' + id, class: id === active ? 'active' : '' }, label)));
}
let lastHash = location.hash;
window.addEventListener('hashchange', () => {
  if (dirty && !confirm('Имате незапазени промени. Да ги изоставя ли?')) { history.replaceState(null, '', lastHash || '#dashboard'); return; }
  dirty = null; lastHash = location.hash;
  parseHash(); render(); window.scrollTo(0, 0);
});
window.addEventListener('beforeunload', e => { if (dirty) { e.preventDefault(); e.returnValue = ''; } });
document.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key === 's' && dirty) { e.preventDefault(); dirty.save(); } });

function render() {
  renderNav();
  removeSaveBar();
  FIN = !!PERM().finance;
  const sec = VIEW_SEC[route.view] || (route.view === 'settings' ? '' : 'dashboard');
  if (sec && !canSee(sec)) {
    RO = false;
    const first = SECTIONS.find(([id]) => canSee(id));
    if (first) { go(first[0]); return; }
    put(app, el('p', { class: 'muted pad' }, 'Все още нямате достъп до раздели. Обърнете се към администратора.'));
    return;
  }
  RO = !!sec && !canEdit(sec);
  renderView();
  if (RO) roify(app);
}
function renderView() {
  const v = route.view;
  if (v === 'deals') return renderDeals();
  if (v === 'orders') return renderOrders();
  if (v === 'order') return renderOrder(route.id);
  if (v === 'clients') return renderClients();
  if (v === 'client') return renderClient(route.id);
  if (v === 'settings') return renderSettings();
  if (v === 'expenses') return renderExpenses();
  if (v === 'purchases') return renderPurchases();
  if (v === 'stock') return renderStock();
  if (v === 'invoices') return renderInvoices();
  if (v === 'documents') return renderDocuments();
  return renderDashboard();
}

// ---------- save bar ----------
function removeSaveBar() { const b = $('.savebar'); if (b) b.remove(); }
function showSaveBar(onSave, onCancel) {
  if (RO) return;
  let bar = $('.savebar');
  if (!bar) {
    bar = el('div', { class: 'savebar' },
      el('span', {}, 'Има незапазени промени'),
      el('button', { class: 'ghost', type: 'button', onclick: () => onCancel() }, 'Откажи'),
      el('button', { class: 'primary', type: 'button', onclick: () => onSave() }, 'Запази'));
    document.body.append(bar);
  }
}
async function saveRecord(type, draft, original) {
  try {
    const r = await api('save', { type, record: draft, baseUpdatedAt: original ? original.updatedAt : null });
    const list = D[type];
    const i = list.findIndex(x => x.id === r.record.id);
    if (i >= 0) list[i] = r.record; else list.push(r.record);
    return r.record;
  } catch (err) {
    if (err.data && err.data.conflict) {
      const i = D[type].findIndex(x => x.id === err.data.record.id);
      if (i >= 0) D[type][i] = err.data.record;
    }
    toast(err.message);
    throw err;
  }
}
async function deleteRecord(type, id) {
  await api('delete', { type, id });
  D[type] = D[type].filter(x => x.id !== id);
}

// ---------- form fields ----------
function fld(def, obj, onChange) {
  const val = obj[def.key];
  const set = v => { obj[def.key] = v; onChange && onChange(def.key, v); };
  const w = el('div', { class: 'field' + (def.half ? ' half' : '') + (def.third ? ' third' : '') });
  if (def.type !== 'bool') w.append(el('label', {}, def.label));
  let input;
  switch (def.type) {
    case 'textarea': input = el('textarea', { rows: def.rows || 3, oninput: e => set(e.target.value) }, val ?? ''); break;
    case 'date': input = el('input', { type: 'date', value: isISO(val) ? val : '', oninput: e => set(e.target.value) });
      if (val && !isISO(val)) w.append(el('small', { class: 'muted' }, 'Предишна стойност: ' + val));
      break;
    case 'money': case 'number': input = el('input', { inputmode: 'decimal', value: val ?? '', placeholder: def.placeholder || '', oninput: e => { const n = num(e.target.value); set(e.target.value.trim() === '' ? '' : (n ?? e.target.value)); } }); break;
    case 'select': {
      const opts = typeof def.options === 'function' ? def.options() : def.options;
      input = el('select', { onchange: e => set(e.target.value) },
        def.empty !== false ? el('option', { value: '' }, def.emptyLabel || '—') : null,
        opts.map(o => { const [v, l] = Array.isArray(o) ? o : [o, o]; return el('option', { value: v, selected: v === val }, l); }));
      if (val && !opts.some(o => (Array.isArray(o) ? o[0] : o) === val)) input.append(el('option', { value: val, selected: true }, val));
      break;
    }
    case 'bool': {
      w.className += ' check';
      w.append(el('label', {}, el('input', { type: 'checkbox', checked: !!val, onchange: e => set(e.target.checked) }), ' ', def.label));
      return w;
    }
    case 'link': {
      input = el('input', { value: val ?? '', placeholder: 'https://…', oninput: e => { set(e.target.value); a.href = e.target.value; a.hidden = !/^https?:/.test(e.target.value); } });
      const a = el('a', { href: val || '#', target: '_blank', rel: 'noopener', class: 'open-link', hidden: !/^https?:/.test(val || '') }, 'Отвори ↗');
      w.append(el('div', { class: 'with-link' }, input, a));
      return w;
    }
    default: input = el('input', { value: val ?? '', placeholder: def.placeholder || '', oninput: e => set(e.target.value) });
      if (def.list) { const id = 'dl-' + def.key; input.setAttribute('list', id); w.append(el('datalist', { id }, def.list.map(o => el('option', { value: o })))); }
  }
  w.append(input);
  return w;
}
const grid = (defs, obj, onChange) => el('div', { class: 'grid' }, defs.map(d => fld(d, obj, onChange)));

function statusBadge(s, kind = 'p') {
  const cls = {
    'Чака аванс': 'amber', 'В подготовка': 'blue', 'В производство': 'blue', 'Готово за доставка': 'violet', 'Доставено': 'green', 'Приключено': 'grey', 'Отказана': 'red',
    'Ново запитване': 'amber', 'Оферта изпратена': 'blue', 'Преговори': 'violet', 'Спечелена': 'green', 'Загубена': 'red',
  }[s] || 'grey';
  return el('span', { class: 'badge ' + cls }, s || '—');
}
const ownerChip = name => name ? el('span', { class: 'chip', title: name }, name.split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase()) : null;
const emptyRow = (cols, text) => el('tr', {}, el('td', { colspan: cols, class: 'muted center' }, text));

// =====================================================================
// DASHBOARD
// =====================================================================
function inPeriod(p) {
  const d = pDate(p);
  if (!d) return false;
  if (ui.year && +d.slice(0, 4) !== +ui.year) return false;
  if (ui.month && +d.slice(5, 7) !== +ui.month) return false;
  return true;
}
function renderDashboardLite() {
  const active = D.projects.filter(p => !P_DONE.includes(p.status));
  const soon = active.filter(p => !P_SHIPPED.includes(p.status) && isISO(p.deadline) && daysFrom(p.deadline) <= 7);
  const kpi = (label, value, sub, cls = '') => el('div', { class: 'kpi ' + cls }, el('div', { class: 'kpi-label' }, label), el('div', { class: 'kpi-value' }, value), sub ? el('div', { class: 'kpi-sub' }, sub) : null);
  put(app,
    el('div', { class: 'page-head' }, el('h1', {}, 'Табло')),
    el('div', { class: 'kpis kpis-3' },
      kpi('Активни поръчки', String(active.length), 'в процес на изпълнение', 'accent'),
      kpi('Срок до 7 дни', String(soon.length), soon.length ? 'вижте „Нужно внимание“' : 'няма спешни'),
      canSee('deals') ? kpi('Сделки в процес', String(D.deals.filter(d => OPEN_STAGES.includes(d.stage)).length), 'запитвания и оферти')
        : kpi('За поръчване', String(purchaseRows().filter(r => TODO_ST.includes(r.k.status || '')).length), 'компонента')),
    el('div', { class: 'dash-cols' },
      el('div', {}, ordersTable(active.sort((a, b) => (isISO(a.deadline) ? a.deadline : '9999').localeCompare(isISO(b.deadline) ? b.deadline : '9999')), 'Активни поръчки (по краен срок)')),
      el('div', {}, attentionCard(), activityCard())));
}
function renderDashboard() {
  if (!FIN) return renderDashboardLite();
  const years = [...new Set([new Date().getFullYear(), ...D.projects.map(p => +pDate(p).slice(0, 4)).filter(Boolean)])].sort((a, b) => b - a);
  const list = D.projects.filter(p => p.status !== 'Отказана' && inPeriod(p)).sort((a, b) => pDate(b).localeCompare(pDate(a)));
  const T = list.reduce((t, p) => { const c = calc(p); for (const k of ['revenue', 'cost', 'margin', 'net', 'paid', 'due', 'corp', 'div']) t[k] += c[k]; t.missing += c.missing ? 1 : 0; return t; },
    { revenue: 0, cost: 0, margin: 0, net: 0, paid: 0, due: 0, corp: 0, div: 0, missing: 0 });
  const open = D.deals.filter(d => OPEN_STAGES.includes(d.stage));
  const openVal = open.reduce((a, d) => a + (num(d.value) || 0), 0);
  const periodLabel = (ui.month ? MONTHS[ui.month - 1] + ' ' : '') + (ui.year || 'Всички години');

  const EXP = expTotal(ui.year, ui.month);
  const NETX = netAfterExp(T.margin, EXP);
  const controls = el('div', { class: 'period' },
    el('select', { onchange: e => { ui.year = +e.target.value; renderDashboard(); } },
      el('option', { value: 0, selected: !ui.year }, 'Всички години'), years.map(y => el('option', { value: y, selected: y === +ui.year }, y))),
    el('select', { onchange: e => { ui.month = +e.target.value; renderDashboard(); } },
      el('option', { value: 0 }, 'Цялата година'), MONTHS.map((m, i) => el('option', { value: i + 1, selected: i + 1 === ui.month }, m))));

  const kpi = (label, value, sub, cls = '') => el('div', { class: 'kpi ' + cls }, el('div', { class: 'kpi-label' }, label), el('div', { class: 'kpi-value' }, value), sub ? el('div', { class: 'kpi-sub' }, sub) : null);
  const s = D.settings || {};
  const kpis = el('div', { class: 'kpis' },
    kpi('Оборот (без ДДС)', money0(T.revenue), `${list.length} поръчки`),
    kpi('Себестойност', money0(T.cost), T.missing ? `⚠ ${T.missing} поръчки с непълни разходи` : 'всички разходи въведени'),
    kpi('Брутен марж', money0(T.margin), T.revenue ? pct(T.margin / T.revenue * 100) + ' от оборота' : '', 'accent'),
    kpi('Общи разходи', EXP ? '− ' + money0(EXP) : money0(0), el('a', { href: '#expenses' }, 'наем, счетоводство, реклама, такси →')),
    kpi('Чиста печалба (без ДДС)', money0(NETX), `след ${num(s.corpTax) ?? 10}% корп. и ${num(s.divTax) ?? 5}% дивидентен данък`, 'strong'),
    kpi('Получени плащания (без ДДС)', money0(T.paid), T.due > 0.005 ? `остават ${money0(T.due)} без ДДС (${money0(T.due * 1.2)} с ДДС)` : 'всичко е платено'),
    kpi('Сделки в процес', String(open.length), openVal ? `на стойност ${money0(openVal)}` : 'отворени запитвания и оферти'));

  // monthly chart for the selected year
  let chart = null;
  if (ui.year) {
    const rows = MONTHS.map((m, i) => {
      const ps = D.projects.filter(p => p.status !== 'Отказана' && +pDate(p).slice(0, 4) === +ui.year && +pDate(p).slice(5, 7) === i + 1);
      const o = ps.reduce((t, p) => { const c = calc(p); t.r += c.revenue; t.mg += c.margin; return t; }, { r: 0, mg: 0, m }); o.n = netAfterExp(o.mg, expTotal(ui.year, i + 1)); return o;
    });
    const max = Math.max(1, ...rows.map(r => r.r));
    chart = el('section', { class: 'card' },
      el('div', { class: 'card-head' }, el('h3', {}, `Оборот и чиста печалба по месеци – ${ui.year}`),
        el('div', { class: 'legend' }, el('span', { class: 'lg rev' }, 'Оборот'), el('span', { class: 'lg net' }, 'Чиста печалба'))),
      el('div', { class: 'bars' }, rows.map((r, i) => el('div', { class: 'bar-col' + (ui.month === i + 1 ? ' sel' : ''), title: `${r.m}: оборот ${money(r.r)}, чиста печалба ${money(r.n)}`, onclick: () => { ui.month = ui.month === i + 1 ? 0 : i + 1; renderDashboard(); } },
        el('div', { class: 'bar-stack' },
          el('div', { class: 'bar rev', style: `height:${r.r / max * 100}%` }),
          el('div', { class: 'bar net', style: `height:${Math.max(0, r.n) / max * 100}%` })),
        el('div', { class: 'bar-val' }, r.r ? money0(r.r).replace(' €', '') : ''),
        el('div', { class: 'bar-label' }, r.m.slice(0, 3))))));
  }

  put(app, 
    el('div', { class: 'page-head' }, el('div', {}, el('h1', {}, 'Табло'), el('div', { class: 'muted small' }, 'Всички суми са без ДДС – оборот, себестойност, разходи, печалба и плащания.')), controls),
    kpis,
    el('div', { class: 'dash-cols' },
      el('div', {}, chart, ordersTable(list, `Поръчки – ${periodLabel}`)),
      el('div', {}, attentionCard(), activityCard())));
}


// ---------- контакт по поръчката ----------
const OC_FIELDS = ['name', 'position', 'phone', 'email'];
const ocHas = k => !!(k && (k.name || k.phone || k.email));
const ocDigits = s => String(s || '').replace(/\D/g, '');
const ocNorm = s => String(s || '').trim().toLowerCase();
function orderContact(p) {
  if (ocHas(p.contact)) return p.contact;
  const c = p.clientId ? byId('clients', p.clientId) : null;
  const k = c && (c.contacts || []).find(ocHas);
  return k || null;
}
function telHref(ph) { return 'tel:' + String(ph).replace(/[^\d+]/g, ''); }
function orderContactLine(p) {
  const k = orderContact(p);
  if (!ocHas(k)) return null;
  const stop = e => e.stopPropagation();
  return el('div', { class: 'cell-contact' },
    k.name ? el('span', {}, '👤 ' + k.name) : null,
    k.phone ? el('a', { href: telHref(k.phone), onclick: stop }, '📞 ' + k.phone) : null,
    k.email ? el('a', { href: 'mailto:' + k.email, onclick: stop }, '✉ ' + k.email) : null);
}
function ocSame(x, k) {
  if (!x) return false;
  if (k.name && ocNorm(x.name) === ocNorm(k.name)) return true;
  if (k.email && ocNorm(x.email) === ocNorm(k.email)) return true;
  const d = ocDigits(k.phone);
  return !!(d && ocDigits(x.phone) === d);
}
function contactCard(p, changed) {
  if (!p.contact) p.contact = { name: '', position: '', phone: '', email: '' };
  const k = p.contact;
  const client = p.clientId ? byId('clients', p.clientId) : null;
  const list = ((client && client.contacts) || []).filter(ocHas);
  if (!ocHas(k) && list.length) OC_FIELDS.forEach(f => { k[f] = list[0][f] || ''; });
  const box = el('div', { class: 'oc' });
  const links = el('div', { class: 'oc-links' });
  const note = el('p', { class: 'muted small oc-note' });
  const drawLinks = () => {
    put(links,
      k.phone ? el('a', { class: 'oc-btn', href: telHref(k.phone) }, '📞 ' + k.phone) : null,
      k.email ? el('a', { class: 'oc-btn', href: 'mailto:' + k.email }, '✉ ' + k.email) : null);
    const known = list.some(x => ocSame(x, k));
    note.textContent = ocHas(k) && p.clientId && !known ? 'Този човек още не е в контактите на клиента – ще бъде добавен там при запазване.' : '';
  };
  const inputs = {};
  const field = (f, label, half) => {
    const inp = el('input', { value: k[f] || '', type: f === 'email' ? 'email' : f === 'phone' ? 'tel' : 'text', oninput: e => { k[f] = e.target.value; changed(); drawLinks(); } });
    inputs[f] = inp;
    return el('div', { class: 'field' + (half ? ' half' : '') }, el('label', {}, label), inp);
  };
  let picker = null;
  if (list.length) {
    const cur = list.findIndex(x => ocSame(x, k));
    picker = el('div', { class: 'field' }, el('label', {}, 'Избери от контактите на клиента'),
      el('select', { onchange: e => {
        const v = e.target.value;
        if (v === 'new') OC_FIELDS.forEach(f => { k[f] = ''; });
        else { const x = list[+v]; OC_FIELDS.forEach(f => { k[f] = x[f] || ''; }); }
        OC_FIELDS.forEach(f => { inputs[f].value = k[f]; });
        changed(); drawLinks();
        if (v === 'new') inputs.name.focus();
      } },
        list.map((x, i) => { const o = el('option', { value: String(i) }, [x.name || x.email || x.phone, x.position].filter(Boolean).join(' – ')); if (i === cur) o.selected = true; return o; }),
        (() => { const o = el('option', { value: 'new' }, '+ Друг / нов човек'); if (cur < 0) o.selected = true; return o; })()));
  }
  put(box, picker,
    el('div', { class: 'grid oc-grid' }, field('name', 'Име', true), field('position', 'Позиция', true), field('phone', 'Телефон', true), field('email', 'Имейл', true)),
    links, note);
  drawLinks();
  return box;
}
async function syncOrderContact(p) {
  const k = p.contact;
  if (!ocHas(k) || !p.clientId) return;
  const orig = byId('clients', p.clientId);
  if (!orig) return;
  const c = clone(orig); c.contacts = c.contacts || [];
  const x = c.contacts.find(y => ocSame(y, k));
  if (!x) c.contacts.push({ name: k.name || '', position: k.position || '', email: k.email || '', phone: k.phone || '' });
  else { let ch = false; OC_FIELDS.forEach(f => { if (!x[f] && k[f]) { x[f] = k[f]; ch = true; } }); if (!ch) return; }
  try { await saveRecord('clients', c, orig); } catch (e) { /* без права за клиенти – поръчката пак е запазена */ }
}

function ordersTable(list, title, opts = {}) {
  if (!FIN) return el('section', { class: 'card' },
    el('div', { class: 'card-head' }, el('h3', {}, title), opts.action || null),
    el('div', { class: 'table-wrap' }, el('table', { class: 'tbl' },
      el('thead', {}, el('tr', {}, ['Поръчка', 'Статус', 'Брой', 'Краен срок', 'Отговорник'].map((h, i) => el('th', { class: i === 2 ? 'num' : '' }, h)))),
      el('tbody', {}, list.length ? list.map(p => {
        const dl = isISO(p.deadline) && !P_SHIPPED.includes(p.status) && !P_DONE.includes(p.status) ? daysFrom(p.deadline) : null;
        return el('tr', { class: 'click', onclick: () => go('order/' + p.id) },
          el('td', {}, el('div', { class: 'cell-title' }, p.title || '(без име)'), el('div', { class: 'cell-sub' }, (opts.hideClient ? '' : clientName(p.clientId) + ' · ') + fmtDate(pDate(p))), orderContactLine(p)),
          el('td', {}, statusBadge(p.status)),
          el('td', { class: 'num' }, calc(p).units || ''),
          el('td', { class: dl !== null && dl <= 7 ? 'bad' : '' }, fmtDate(p.deadline)),
          el('td', {}, p.owner || ''));
      }) : emptyRow(5, 'Няма поръчки.')))));
  const tot = { revenue: 0, cost: 0, margin: 0, net: 0, due: 0 };
  const rows = list.map(p => {
    const c = calc(p);
    for (const k in tot) tot[k] += c[k];
    return el('tr', { class: 'click', onclick: () => go('order/' + p.id) },
      el('td', {}, el('div', { class: 'cell-title' }, p.title || '(без име)'), el('div', { class: 'cell-sub' }, (opts.hideClient ? '' : clientName(p.clientId) + ' · ') + fmtDate(pDate(p))), orderContactLine(p)),
      el('td', {}, statusBadge(p.status)),
      el('td', { class: 'num' }, money(c.revenue)),
      el('td', { class: 'num' }, money(c.cost), c.missing ? el('span', { class: 'warn-dot', title: `${comps(c.missing)} цена – себестойността не е пълна` }, ' ⚠') : null),
      el('td', { class: 'num strong' }, money(c.margin)),
      el('td', { class: 'num ' + (c.missing && !c.cost ? 'muted' : c.marginPct >= 40 ? 'good' : c.marginPct < 25 ? 'bad' : '') }, c.missing && !c.cost ? '—' : (c.missing ? '≈ ' : '') + pct(c.marginPct)),
      el('td', { class: 'num strong net' }, money(c.net)),
      el('td', { class: 'num ' + (c.due > 0.005 ? (P_SHIPPED.includes(p.status) ? 'bad' : '') : 'muted') }, c.due > 0.005 ? money(c.due) : 'платено'));
  });
  return el('section', { class: 'card' },
    el('div', { class: 'card-head' }, el('h3', {}, title), opts.action || null),
    el('div', { class: 'table-wrap' }, el('table', { class: 'tbl' },
      el('thead', {}, el('tr', {}, ['Поръчка', 'Статус', 'Оборот', 'Себестойност', 'Марж', 'Марж %', 'Чиста печалба', 'За получаване'].map((h, i) => el('th', { class: i > 1 ? 'num' : '' }, h)))),
      el('tbody', {}, rows.length ? rows : emptyRow(8, 'Няма поръчки за този период.')),
      rows.length ? el('tfoot', {}, el('tr', {}, el('td', {}, 'Общо'), el('td', {}),
        el('td', { class: 'num' }, money(tot.revenue)), el('td', { class: 'num' }, money(tot.cost)), el('td', { class: 'num' }, money(tot.margin)),
        el('td', { class: 'num' }, tot.revenue ? pct(tot.margin / tot.revenue * 100) : '—'), el('td', { class: 'num net' }, money(tot.net)), el('td', { class: 'num' }, money(tot.due)))) : null)));
}

function newInquiries() {
  const linked = new Set(D.deals.map(d => d.inquiryId).filter(Boolean));
  return INQ.filter(q => !q.handled && (q.status || 'Ново') === 'Ново' && !linked.has(q.id));
}

function attentionCard() {
  const items = [];
  const t = todayISO();
  newInquiries().forEach(q => items.push({ pr: 0, icon: '✉', text: `Ново запитване от сайта: ${q.company || q.name || q.email}`, href: '#deals' }));
  D.deals.filter(d => OPEN_STAGES.includes(d.stage) && isISO(d.followUp) && d.followUp <= t)
    .forEach(d => items.push({ pr: 1, icon: '↻', text: `Follow-up: ${d.title}${d.followUp < t ? ' (просрочен от ' + fmtDate(d.followUp) + ')' : ' – днес'}`, deal: d.id }));
  D.projects.filter(p => !P_DONE.includes(p.status) && !P_SHIPPED.includes(p.status) && isISO(p.deadline) && daysFrom(p.deadline) <= 7)
    .forEach(p => { const n = daysFrom(p.deadline); items.push({ pr: 1, icon: '⏱', text: `${p.title}: срок ${fmtDate(p.deadline)} (${n < 0 ? 'просрочен с ' + -n + ' дни' : n === 0 ? 'днес' : 'след ' + n + ' дни'})`, href: '#order/' + p.id }); });
  D.projects.filter(p => P_SHIPPED.includes(p.status)).forEach(p => { const c = calc(p); if (c.due > 0.005) items.push({ pr: 2, icon: '€', text: `${p.title}: доставено, остават ${money(c.due)} за плащане`, href: '#order/' + p.id }); });
  D.projects.filter(p => p.status === 'Чака аванс').forEach(p => items.push({ pr: 3, icon: '€', text: `${p.title}: чака аванс`, href: '#order/' + p.id }));
  const miss = D.projects.filter(p => !P_DONE.includes(p.status) && calc(p).missing);
  if (miss.length === 1) items.push({ pr: 4, icon: '⚠', text: `${miss[0].title}: ${comps(calc(miss[0]).missing)} покупна цена – печалбата е приблизителна`, href: '#order/' + miss[0].id });
  else if (miss.length) items.push({ pr: 4, icon: '⚠', text: `${miss.length} активни поръчки имат компоненти без покупна цена – печалбата им е приблизителна. Попълнете цените, щом имате фактурите.`, href: '#orders' });
  const toOrder = purchaseRows().filter(r => TODO_ST.includes(r.k.status || '')).length;
  if (toOrder) items.push({ pr: 3.5, icon: '🛒', text: `${toOrder} компонента за поръчване от доставчици`, href: '#purchases' });
  const unpaidInv = (D.invoices || []).filter(f => !f.paid).length;
  if (unpaidInv) items.push({ pr: 3.6, icon: '🧾', text: `${unpaidInv} неплатени фактури към доставчици`, href: '#invoices' });
  for (let i = items.length - 1; i >= 0; i--) {
    const ic = items[i].icon;
    if ((!FIN && ['€', '⚠', '🧾'].includes(ic)) || (ic === '🛒' && !canSee('purchases')) || (ic === '🧾' && !canSee('invoices'))) items.splice(i, 1);
  }
  items.sort((a, b) => a.pr - b.pr);
  return el('section', { class: 'card' }, el('div', { class: 'card-head' }, el('h3', {}, 'Нужно внимание'), el('span', { class: 'muted' }, items.length)),
    items.length ? el('ul', { class: 'attn' }, items.slice(0, 25).map(i => el('li', {},
      el('span', { class: 'attn-icon' }, i.icon),
      i.deal ? el('a', { href: '#deals', onclick: e => { e.preventDefault(); openDeal(byId('deals', i.deal)); } }, i.text) : el('a', { href: i.href }, i.text))))
      : el('p', { class: 'muted pad' }, 'Всичко е наред. 🎉'));
}

function activityCard() {
  const log = (D.log || []).slice(-12).reverse();
  const href = l => l.type === 'projects' ? '#order/' + l.id : l.type === 'clients' ? '#client/' + l.id : l.type === 'invoices' ? '#invoices' : l.type === 'documents' ? '#documents' : '#deals';
  return el('section', { class: 'card' }, el('div', { class: 'card-head' }, el('h3', {}, 'Последни промени')),
    log.length ? el('ul', { class: 'log' }, log.map(l => el('li', {},
      el('strong', {}, l.by), ' ', l.what, ' ', l.title ? el('a', { href: href(l) }, l.title) : '',
      el('div', { class: 'muted small' }, new Date(l.at).toLocaleString('bg-BG', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })))))
      : el('p', { class: 'muted pad' }, 'Още няма промени.'));
}

// =====================================================================
// DEALS (pipeline)
// =====================================================================
function renderDeals() {
  const q = norm(ui.q);
  const match = d => (!ui.owner || d.owner === ui.owner) && (!q || norm(d.title + ' ' + clientName(d.clientId) + ' ' + d.description).includes(q));
  const cutoff = Date.now() - 60 * 86400000;
  const recent = d => ui.showClosed || OPEN_STAGES.includes(d.stage) || (d.updatedAt || 0) > cutoff || (isISO(d.offerDate) && new Date(d.offerDate).getTime() > cutoff);
  const deals = D.deals.filter(match);
  let hiddenCount = 0;

  const cols = STAGES.map(stage => {
    const all = deals.filter(d => d.stage === stage);
    const shown = all.filter(recent);
    hiddenCount += all.length - shown.length;
    const sum = all.reduce((a, d) => a + (num(d.value) || 0), 0);
    const col = el('div', { class: 'kcol', 'data-stage': stage },
      el('div', { class: 'kcol-head' }, el('span', {}, stage), el('span', { class: 'muted' }, FIN ? `${all.length} · ${money0(sum)}` : String(all.length))),
      el('div', { class: 'kcol-body' }, shown.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)).map(dealCard)));
    col.addEventListener('dragover', e => { e.preventDefault(); col.classList.add('over'); });
    col.addEventListener('dragleave', () => col.classList.remove('over'));
    col.addEventListener('drop', async e => {
      e.preventDefault(); col.classList.remove('over');
      const d = byId('deals', e.dataTransfer.getData('text/plain'));
      if (!d || d.stage === stage) return;
      const draft = clone(d); draft.stage = stage;
      try { const saved = await saveRecord('deals', draft, d); renderDeals(); if (stage === 'Спечелена' && !saved.projectId) openDeal(saved, true); }
      catch { renderDeals(); }
    });
    return col;
  });

  const inq = newInquiries();
  put(app, 
    el('div', { class: 'page-head' }, el('h1', {}, 'Сделки'),
      el('div', { class: 'tools' },
        el('input', { type: 'search', class: 'search', placeholder: 'Търсене…', value: ui.q, oninput: e => { ui.q = e.target.value; clearTimeout(renderDeals.t); renderDeals.t = setTimeout(() => { renderDeals(); const s = $('.search'); s.focus(); s.setSelectionRange(s.value.length, s.value.length); }, 250); } }),
        el('select', { onchange: e => { ui.owner = e.target.value; renderDeals(); } }, el('option', { value: '' }, 'Всички отговорници'), owners().map(o => el('option', { value: o, selected: o === ui.owner }, o))),
        el('button', { class: 'primary', onclick: () => openDeal(null) }, '+ Нова сделка'))),
    inq.length ? el('section', { class: 'card inq-strip' }, el('div', { class: 'card-head' }, el('h3', {}, `Нови запитвания от сайта (${inq.length})`), el('a', { href: '/admin/#inquiries' }, 'Всички запитвания ↗')),
      el('div', { class: 'inq-list' }, inq.map(q => el('div', { class: 'inq' },
        el('div', {}, el('strong', {}, q.company || q.name || q.email), el('div', { class: 'muted small' }, [q.name, q.occasion, q.quantity ? q.quantity + ' бр.' : '', q.budget, new Date(q.date).toLocaleDateString('bg-BG')].filter(Boolean).join(' · '))),
        el('button', { class: 'secondary sm', onclick: () => dealFromInquiry(q) }, 'Създай сделка'))))) : null,
    el('div', { class: 'kanban' }, cols),
    el('p', { class: 'muted small center' }, hiddenCount ? `Скрити са ${hiddenCount} спечелени/загубени сделки, по-стари от 60 дни. ` : '',
      el('a', { href: '#', onclick: e => { e.preventDefault(); ui.showClosed = !ui.showClosed; renderDeals(); } }, ui.showClosed ? 'Скрий старите' : (hiddenCount ? 'Покажи всички' : '')),
      ' Плъзнете карта в друга колона, за да смените етапа.'));
}

function dealCard(d) {
  const fu = d.followUp && OPEN_STAGES.includes(d.stage) ? daysFrom(d.followUp) : null;
  const card = el('div', { class: 'kcard', draggable: 'true', onclick: () => openDeal(d) },
    el('div', { class: 'kcard-title' }, d.title || '(без име)'),
    el('div', { class: 'muted small' }, clientName(d.clientId)),
    el('div', { class: 'kcard-foot' },
      el('span', { class: 'strong' }, num(d.value) ? money0(num(d.value)) : (d.budget ? d.budget : '')),
      el('span', { class: 'kcard-meta' },
        fu !== null ? el('span', { class: 'fu ' + (fu < 0 ? 'bad' : fu === 0 ? 'warn' : '') }, '↻ ' + fmtDate(d.followUp)) : null,
        d.projectId ? el('a', { href: '#order/' + d.projectId, onclick: e => e.stopPropagation(), title: 'Отвори поръчката' }, '📦') : null,
        ownerChip(d.owner))));
  card.addEventListener('dragstart', e => { e.dataTransfer.setData('text/plain', d.id); card.classList.add('dragging'); });
  card.addEventListener('dragend', () => card.classList.remove('dragging'));
  return card;
}

const DEAL_FIELDS = () => [
  { key: 'title', label: 'Заглавие на сделката', placeholder: 'напр. TESY – Коледа 2027' },
  { key: 'stage', label: 'Етап', type: 'select', options: STAGES, empty: false, half: true },
  { key: 'owner', label: 'Отговорник', type: 'select', options: owners, half: true },
  { key: 'occasion', label: 'Повод', list: OCCASIONS, half: true },
  { key: 'source', label: 'Източник', list: SOURCES, half: true },
  { key: 'requestDate', label: 'Дата на запитване', type: 'date', half: true },
  { key: 'offerDate', label: 'Дата на офертата', type: 'date', half: true },
  { key: 'qty', label: 'Брой', half: true, third: true },
  { key: 'budget', label: 'Бюджет / комплект', half: true },
  { key: 'deadline', label: 'Краен срок за доставка', type: 'date', half: true },
  { key: 'value', label: 'Стойност на сделката (€ без ДДС)', type: 'money', half: true, show: () => FIN },
  { key: 'nextStep', label: 'Следваща стъпка' },
  { key: 'followUp', label: 'Дата за follow-up', type: 'date', half: true },
  { key: 'missingInfo', label: 'Липсваща информация', half: true },
  { key: 'lostReason', label: 'Причина за отказ', show: d => d.stage === 'Загубена' },
  { key: 'offerLink', label: 'Оферта (линк или име на файла)', type: 'link' },
  { key: 'description', label: 'Какво търси клиентът / бележки', type: 'textarea', rows: 5 },
];

function clientPicker(obj, key = 'clientId') {
  const w = el('div', { class: 'field' }, el('label', {}, 'Клиент'));
  const sorted = [...D.clients].sort((a, b) => a.company.localeCompare(b.company, 'bg'));
  const newBox = el('input', { placeholder: 'Име на новата фирма', hidden: true, oninput: e => { obj._newClient = e.target.value; } });
  const sel = el('select', { onchange: e => { const v = e.target.value; newBox.hidden = v !== '__new'; obj[key] = v === '__new' ? '' : v; if (v === '__new') newBox.focus(); } },
    el('option', { value: '' }, '— изберете клиент —'),
    el('option', { value: '__new' }, '+ Нов клиент…'),
    sorted.map(c => el('option', { value: c.id, selected: c.id === obj[key] }, c.company)));
  w.append(sel, newBox);
  return w;
}
async function ensureClient(obj, contact) {
  if (obj.clientId || !obj._newClient) { delete obj._newClient; return; }
  const name = obj._newClient.trim();
  delete obj._newClient;
  if (!name) return;
  const existing = D.clients.find(c => norm(c.company) === norm(name));
  if (existing) { obj.clientId = existing.id; return; }
  const c = await saveRecord('clients', { company: name, type: 'Prospect', contacts: contact ? [contact] : [], owner: ME.name });
  obj.clientId = c.id;
}

function openDeal(deal, suggestProject = false, preset = null) {
  const original = deal;
  const d = deal ? clone(deal) : Object.assign({ stage: 'Ново запитване', owner: ME.name, requestDate: todayISO(), clientId: '' }, preset || {});
  const dlg = el('dialog', { class: 'modal' });
  const close = () => { dlg.close(); dlg.remove(); };
  const body = el('div', { class: 'modal-body' });
  const draw = () => {
    put(body, clientPicker(d), el('div', { class: 'grid' }, DEAL_FIELDS().filter(f => !f.show || f.show(d)).map(f => fld(f, d, k => { if (k === 'stage') draw(); }))));
  };
  draw();
  const proj = d.projectId && byId('projects', d.projectId);
  const save = async (after) => {
    if (!d.title || !d.title.trim()) { toast('Въведете заглавие на сделката.'); return; }
    try {
      await ensureClient(d, preset && preset._contact);
      delete d._contact;
      const saved = await saveRecord('deals', d, original);
      if (saved.inquiryId) api('inquiry-handled', { id: saved.inquiryId, handled: true }, '/admin/api.php').then(() => { const q = INQ.find(x => x.id === saved.inquiryId); if (q) q.handled = true; }).catch(() => {});
      close();
      toast('Сделката е запазена.', 'ok');
      if (after) await after(saved); else render();
    } catch { /* toast shown */ }
  };
  put(dlg,
    el('div', { class: 'modal-head' }, el('h2', {}, deal ? 'Сделка' : 'Нова сделка'), el('button', { class: 'ghost sm', onclick: close }, '✕')),
    suggestProject ? el('div', { class: 'note ok' }, 'Сделката е спечелена! Създайте поръчка, за да следите изпълнението, разходите и печалбата.') : null,
    body,
    el('div', { class: 'modal-foot' },
      deal ? el('button', { class: 'ghost danger', onclick: async () => {
        if (!confirm('Да изтрия ли тази сделка?')) return;
        try { await deleteRecord('deals', deal.id); close(); render(); toast('Сделката е изтрита.', 'ok'); } catch (err) { toast(err.message); }
      } }, 'Изтрий') : null,
      el('span', { class: 'spacer' }),
      proj ? el('a', { class: 'btn secondary', href: '#order/' + proj.id, onclick: close }, 'Отвори поръчката') :
        el('button', { class: suggestProject ? 'primary' : 'secondary', onclick: () => save(projectFromDeal) }, 'Запази и създай поръчка'),
      el('button', { class: 'primary', onclick: () => save() }, 'Запази')));
  document.body.append(dlg);
  dlg.showModal();
}

async function projectFromDeal(deal) {
  const qty = num(deal.qty), val = num(deal.value);
  const p = {
    clientId: deal.clientId, dealId: deal.id, title: deal.title, occasion: deal.occasion, owner: deal.owner || ME.name, status: 'Чака аванс',
    orderDate: todayISO(), deadline: isISO(deal.deadline) ? deal.deadline : '', notes: '',
    sales: [{ name: deal.title, qty: qty || 1, price: val ? Math.round(val / (qty || 1) * 100) / 100 : '' }],
    components: [], payments: [{ label: 'Аванс 50%', amount: val ? val / 2 : '', paid: false, date: '' }, { label: 'Доплащане 50%', amount: val ? val / 2 : '', paid: false, date: '' }], checklist: {},
  };
  try {
    const saved = await saveRecord('projects', p, null);
    const fresh = byId('deals', deal.id);
    const dd = clone(fresh); dd.projectId = saved.id; if (dd.stage !== 'Спечелена') dd.stage = 'Спечелена';
    await saveRecord('deals', dd, fresh);
    go('order/' + saved.id);
  } catch { render(); }
}

function dealFromInquiry(q) {
  const company = q.company || q.name || q.email || '';
  const existing = D.clients.find(c => (q.company && norm(c.company) === norm(q.company)) || (q.email && (c.contacts || []).some(x => norm(x.email).includes(norm(q.email)))));
  const desc = [q.lookingFor && 'Какво търсят: ' + q.lookingFor, q.product && 'Продукт: ' + q.product, q.configuration && 'Конфигурация: ' + q.configuration, q.catalog && 'Каталог: ' + q.catalog,
    q.employees && 'Служители: ' + q.employees, q.message && 'Съобщение: ' + q.message, q.page && 'Страница: ' + q.page,
    (q.email || q.phone) && 'Контакт: ' + [q.name, q.email, q.phone].filter(Boolean).join(', ')].filter(Boolean).join('\n');
  openDeal(null, false, {
    clientId: existing ? existing.id : '', _newClient: existing ? '' : company,
    title: `${company} – ${q.occasion || 'запитване'}`, occasion: q.occasion || '', qty: q.quantity || '', budget: q.budget || '',
    deadline: isISO(q.deliveryDate) ? q.deliveryDate : '', source: 'Сайт' + (q.utm_source ? ' (' + q.utm_source + ')' : ''),
    requestDate: q.date ? String(q.date).slice(0, 10) : todayISO(), description: desc, inquiryId: q.id,
    _contact: { name: q.name || '', position: '', email: q.email || '', phone: q.phone || '' },
  });
  // show the new-client name pre-filled
  setTimeout(() => {
    if (existing) return;
    const sel = $('dialog.modal select'); const box = $('dialog.modal .field input[placeholder="Име на новата фирма"]');
    if (sel && box) { sel.value = '__new'; box.hidden = false; box.value = company; }
  }, 0);
}

// =====================================================================
// ORDERS
// =====================================================================
function renderOrders() {
  const q = norm(ui.q);
  const f = ui.orderFilter;
  const list = D.projects.filter(p => (f === 'all' || (f === 'active' ? !P_DONE.includes(p.status) : p.status === f))
    && (!ui.owner || p.owner === ui.owner) && (!q || norm(p.title + ' ' + clientName(p.clientId)).includes(q)))
    .sort((a, b) => (isISO(a.deadline) ? a.deadline : '9999').localeCompare(isISO(b.deadline) ? b.deadline : '9999') || pDate(b).localeCompare(pDate(a)));
  put(app, 
    el('div', { class: 'page-head' }, el('h1', {}, 'Поръчки'),
      el('div', { class: 'tools' },
        el('input', { type: 'search', class: 'search', placeholder: 'Търсене…', value: ui.q, oninput: e => { ui.q = e.target.value; clearTimeout(renderOrders.t); renderOrders.t = setTimeout(() => { renderOrders(); const s = $('.search'); s.focus(); s.setSelectionRange(s.value.length, s.value.length); }, 250); } }),
        el('select', { onchange: e => { ui.orderFilter = e.target.value; renderOrders(); } },
          [['active', 'Активни'], ['all', 'Всички'], ...P_STATUSES.map(s => [s, s])].map(([v, l]) => el('option', { value: v, selected: v === f }, l))),
        el('select', { onchange: e => { ui.owner = e.target.value; renderOrders(); } }, el('option', { value: '' }, 'Всички отговорници'), owners().map(o => el('option', { value: o, selected: o === ui.owner }, o))),
        el('button', { class: 'primary', onclick: () => newProject() }, '+ Нова поръчка'))),
    ordersTable(list, f === 'active' ? 'Активни поръчки (по краен срок)' : 'Поръчки'));
}

async function newProject(clientId = '') {
  const p = { clientId, title: '', status: 'Чака аванс', occasion: '', owner: ME.name, orderDate: todayISO(), sales: [{ name: '', qty: '', price: '' }], components: [], payments: [{ label: 'Аванс 50%', amount: '', paid: false }, { label: 'Доплащане 50%', amount: '', paid: false }], checklist: {} };
  renderOrder(null, p);
}

function renderOrder(id, fresh = null) {
  const original = id ? byId('projects', id) : null;
  if (id && !original) { put(app, el('p', { class: 'error' }, 'Поръчката не е намерена.'), el('a', { href: '#orders' }, '← Към поръчките')); return; }
  const p = fresh || clone(original);
  p.sales = p.sales || []; p.components = p.components || []; p.payments = p.payments || []; p.checklist = p.checklist || {};
  ensureCids(p);
  const changed = () => {
    dirty = { save: doSave };
    showSaveBar(doSave, () => { dirty = null; render(); });
    updateSummary();
  };
  async function doSave() {
    if (!p.title || !p.title.trim()) { toast('Въведете име на поръчката.'); return; }
    try {
      await ensureClient(p);
      for (const k of p.components) { const it = k.stockId && byId('stock', k.stockId); if (!it) { if (k.stockId) k.stockId = ''; continue; }
        if (!k.status || k.status === 'Предстои') k.status = 'На склад'; if (!k.supplier) k.supplier = it.supplier || 'Склад'; if (FIN && num(k.unitCost) === null && num(it.unitCost) !== null) k.unitCost = num(it.unitCost);
        if (!String(k.note || '').includes('склад')) k.note = [k.note, 'от склада'].filter(Boolean).join('; '); }
      const saved = await saveRecord('projects', p, original);
      await syncOrderStock(saved);
      await syncOrderContact(saved && saved.clientId ? Object.assign({}, saved, { contact: p.contact }) : p);
      dirty = null; removeSaveBar();
      toast('Поръчката е запазена.', 'ok');
      if (!id) { lastHash = '#order/' + saved.id; history.replaceState(null, '', lastHash); route.id = saved.id; }
      renderOrder(saved.id);
    } catch (err) { if (err.data && err.data.conflict) { dirty = null; renderOrder(id); } }
  }

  // summary (live)
  const summary = el('aside', { class: 'card summary' });
  function updateSummary() {
    const c = calc(p);
    if (!FIN) {
      const r2 = (l, v) => el('div', { class: 'sum-row' }, el('span', {}, l), el('span', {}, v));
      const dl = isISO(p.deadline) ? daysFrom(p.deadline) : null;
      put(summary, el('h3', {}, 'Изпълнение'),
        r2('Статус', p.status || '—'), r2('Брой комплекти', c.units || '—'),
        r2('Краен срок', isISO(p.deadline) ? fmtDate(p.deadline) + (dl !== null && !P_SHIPPED.includes(p.status) ? (dl < 0 ? ` (просрочен с ${-dl} дни)` : dl === 0 ? ' (днес)' : ` (след ${dl} дни)`) : '') : '—'),
        r2('Отговорник', p.owner || '—'),
        r2('Компоненти', `${(p.components || []).filter(k => ['Получено', 'На склад'].includes(k.status)).length} от ${(p.components || []).length} получени`));
      return;
    }
    const row = (l, v, cls = '') => el('div', { class: 'sum-row ' + cls }, el('span', {}, l), el('span', {}, v));
    put(summary, 
      el('h3', {}, 'Финансов резултат'),
      row('Оборот (без ДДС)', money(c.revenue)),
      row('Себестойност', '− ' + money(c.cost)),
      row('Брутен марж', money(c.margin), 'big'),
      row('Марж %', pct(c.marginPct), c.marginPct >= 40 ? 'good' : c.marginPct < 25 ? 'bad' : ''),
      row(`Корпоративен данък ${nf0.format(c.corpRate * 100)}%`, '− ' + money(c.corp), 'muted'),
      row(`Дивидентен данък ${nf0.format(c.divRate * 100)}%`, '− ' + money(c.div), 'muted'),
      row('Чиста печалба', money(c.net), 'net'),
      c.units > 1 ? row('Чиста печалба на брой', money(c.net / c.units), 'muted small') : null,
      c.missing ? el('div', { class: 'note warn' }, `⚠ ${comps(c.missing)} покупна цена – себестойността и печалбата са приблизителни.`) : null,
      el('hr'),
      row('Получено', money(c.paid)),
      row('Остава за получаване', money(c.due), c.due > 0.005 ? 'strong' : 'muted'));
  }

  // sales lines
  const salesBox = el('div');
  const drawSales = () => { put(salesBox, lineTable(p.sales,
    FIN ? [['name', 'Позиция / комплект', 'text'], ['qty', 'Брой', 'num'], ['price', 'Цена / бр. (без ДДС)', 'num']] : [['name', 'Позиция / комплект', 'text'], ['qty', 'Брой', 'num']],
    FIN ? l => (num(l.qty) || 0) * (num(l.price) || 0) : null, () => ({ name: '', qty: '', price: '' }), changed, drawSales, '+ Позиция'));
    if (!FIN && id) roify(salesBox); };
  drawSales();

  const compBox = el('div');
  const suppliers = [...new Set(D.projects.flatMap(x => (x.components || []).map(k => k.supplier)).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'bg'));
  const drawComps = () => put(compBox, lineTable(p.components,
    [['name', 'Компонент', 'text'], ['supplier', 'Доставчик', 'text', suppliers], ['qty', 'Брой', 'num'], ['unitCost', 'Покупна цена / бр.', 'num'], ['status', 'Статус', 'select', COMP_STATUSES], ['note', 'Фактура / бележка', 'text'], ...(D.stock && D.stock.length ? [['stockId', 'От склад', 'select', stockOpts]] : []), ['extra', 'Доп.', 'bool']].filter(c => FIN || c[0] !== 'unitCost'),
    FIN ? k => num(k.unitCost) === null ? null : (num(k.qty) || 0) * num(k.unitCost) : null, () => ({ cid: newCid(), name: '', supplier: '', qty: p.sales.length === 1 ? (num(p.sales[0].qty) || '') : '', unitCost: '', status: '', note: '' }), changed, drawComps, '+ Компонент / разход'));
  drawComps();

  const payBox = el('div');
  const drawPays = () => put(payBox, lineTable(p.payments,
    [['label', 'Плащане', 'text'], ['amount', 'Сума (без ДДС)', 'num'], ['date', 'Дата', 'date'], ['paid', 'Получено', 'bool']],
    null, () => ({ label: '', amount: '', date: '', paid: false }), changed, drawPays, '+ Плащане'));
  drawPays();

  const MAIN = [
    { key: 'status', label: 'Статус', type: 'select', options: P_STATUSES, empty: false, half: true },
    { key: 'owner', label: 'Отговорник', type: 'select', options: owners, half: true },
    { key: 'occasion', label: 'Повод', list: OCCASIONS, half: true },
    { key: 'orderDate', label: 'Дата на поръчката', type: 'date', half: true },
    { key: 'deadline', label: 'Краен срок', type: 'date', half: true },
    { key: 'deliveryDate', label: 'Дата на доставка', type: 'date', half: true },
    { key: 'deliveryInfo', label: 'Доставка – адрес, лице, куриер', type: 'textarea', rows: 2 },
    { key: 'invoiceNo', label: 'Фактура №', half: true },
    { key: 'driveLink', label: 'Папка в Drive / снимки', type: 'link', half: true },
    { key: 'notes', label: 'Бележки', type: 'textarea', rows: 3 },
  ];
  const deal = p.dealId && byId('deals', p.dealId);
  const titleInput = el('input', { class: 'title-input', value: p.title || '', placeholder: 'Име на поръчката, напр. TESY – Коледа 2027', oninput: e => { p.title = e.target.value; changed(); } });
  updateSummary();
  put(app, 
    el('div', { class: 'crumbs' }, el('a', { href: '#orders' }, '← Поръчки'), p.clientId ? [' · ', el('a', { href: '#client/' + p.clientId }, clientName(p.clientId))] : null,
      deal ? [' · ', el('a', { href: '#deals', onclick: e => { e.preventDefault(); openDeal(deal); } }, 'сделка')] : null),
    el('div', { class: 'page-head' }, titleInput, statusBadge(p.status)),
    el('div', { class: 'order-cols' },
      el('div', { class: 'order-main' },
        el('section', { class: 'card' }, el('h3', {}, 'Контакт по поръчката'), contactCard(p, () => changed())),
        el('section', { class: 'card' }, el('h3', {}, 'Основни данни'), p.clientId && id ? null : clientPicker(p), grid(MAIN, p, () => changed())),
        el('section', { class: 'card' }, el('h3', {}, 'Продажба към клиента'), el('p', { class: 'muted small' }, 'Ако в поръчката има различни комплекти, добавете всеки на отделен ред.'), salesBox),
        el('section', { class: 'card' }, el('h3', {}, FIN ? 'Себестойност – компоненти и разходи' : 'Компоненти'), el('p', { class: 'muted small' }, FIN ? 'Всичко, което плащате за поръчката: продукти, кутии, печат, брандиране, транспорт, труд. Редовете без цена не се смятат.' : 'Какво влиза в комплекта, от кой доставчик и докъде е.'), compBox),
        id && canSee('documents') ? docsCard('Документи по поръчката', d => d.projectId === id, { projectId: id }, { hideProject: true, empty: 'Качете тук спецификацията, договора, фактурите и протоколите за тази поръчка.' }) : null,
        id && FIN && canSee('invoices') ? invoicesCard(id) : null,
        FIN ? el('section', { class: 'card' }, el('h3', {}, 'Плащания от клиента'), payBox) : null,
        el('section', { class: 'card' }, el('h3', {}, 'Чеклист'), el('div', { class: 'checks' }, CHECKS.map(([k, l]) => fld({ key: k, label: l, type: 'bool' }, p.checklist, () => changed())))),
        id ? el('div', { class: 'danger-zone' }, el('span', { class: 'muted small' }, `Последна промяна: ${original.updatedBy || ''}, ${original.updatedAt ? new Date(original.updatedAt).toLocaleString('bg-BG') : ''}`),
          el('button', { class: 'ghost danger sm', onclick: async () => {
            if (!confirm('Да изтрия ли поръчката? Това не може да се върне от панела.')) return;
            try { await deleteRecord('projects', id); dirty = null; toast('Поръчката е изтрита.', 'ok'); go('orders'); } catch (err) { toast(err.message); }
          } }, 'Изтрий поръчката')) : null),
      summary));
  if (!id) { titleInput.focus(); changed(); }
}

function invoicesCard(pid) {
  const invs = (D.invoices || []).filter(f => (f.lines || []).some(l => l.projectId === pid)).sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
  const sumFor = f => f.lines.filter(l => l.projectId === pid).reduce((a, l) => a + (num(l.qty) || 0) * (num(l.price) || 0), 0);
  const total = invs.reduce((a, f) => a + sumFor(f), 0);
  return el('section', { class: 'card' },
    el('div', { class: 'card-head' }, el('h3', {}, 'Фактури от доставчици по тази поръчка'),
      el('button', { class: 'secondary sm', onclick: () => { if (dirty) { toast('Първо запазете промените по поръчката.'); return; } openInvoice(null, { projectId: pid }); } }, '+ Въведи фактура')),
    invs.length ? el('ul', { class: 'mini' }, invs.map(f => el('li', { class: 'click', onclick: () => { if (dirty) { toast('Първо запазете промените по поръчката.'); return; } openInvoice(f); } },
      el('span', {}, f.supplier, ' · № ', f.number, el('div', { class: 'cell-sub' }, fmtDate(f.date) + ' · ' + f.lines.filter(l => l.projectId === pid).map(l => l.name).join(', '))),
      el('span', { class: 'num' }, money(sumFor(f)), el('div', { class: 'cell-sub' }, f.paid ? 'платена' : 'неплатена')))))
      : el('p', { class: 'muted pad' }, 'Още няма въведени фактури. Когато дойде фактура за тази поръчка, въведете я тук – цената влиза автоматично в себестойността.'),
    invs.length ? el('p', { class: 'muted small' }, `Общо по фактури за тази поръчка: ${money(total)} без ДДС`) : null);
}

function lineTable(rows, cols, rowTotal, blank, changed, redraw, addLabel) {
  const totalCell = (r) => { const t = rowTotal(r); return t === null ? '—' : money(t); };
  const body = el('tbody', {}, rows.map((r, i) => {
    const tr = el('tr', {});
    let tcell = null;
    for (const [key, , type, opts] of cols) {
      let input;
      const upd = v => { r[key] = v; if (tcell) tcell.textContent = totalCell(r); changed(); };
      if (type === 'bool') input = el('input', { type: 'checkbox', checked: !!r[key], onchange: e => upd(e.target.checked) });
      else if (type === 'select') { const os = typeof opts === 'function' ? opts() : opts; input = el('select', { onchange: e => upd(e.target.value) }, os.map(o => { const [v, l] = Array.isArray(o) ? o : [o, o]; return el('option', { value: v, selected: v === (r[key] || '') }, l || '—'); })); }
      else if (type === 'date') input = el('input', { type: 'date', value: isISO(r[key]) ? r[key] : '', oninput: e => upd(e.target.value) });
      else if (type === 'num') input = el('input', { inputmode: 'decimal', class: 'num', value: r[key] ?? '', oninput: e => { const n = num(e.target.value); upd(e.target.value.trim() === '' ? '' : (n ?? e.target.value)); } });
      else {
        input = el('input', { value: r[key] ?? '', oninput: e => upd(e.target.value) });
        if (opts) { const lid = 'dl-' + key; input.setAttribute('list', lid); if (!document.getElementById(lid)) document.body.append(el('datalist', { id: lid }, opts.map(o => el('option', { value: o })))); }
      }
      tr.append(el('td', { class: type === 'num' ? 'num' : type === 'bool' ? 'center' : '' }, input));
    }
    if (rowTotal) { tcell = el('td', { class: 'num total' }, totalCell(r)); tr.append(tcell); }
    tr.append(el('td', { class: 'row-x' }, el('button', { class: 'ghost sm', title: 'Премахни реда', onclick: () => { rows.splice(i, 1); changed(); redraw(); } }, '✕')));
    return tr;
  }));
  const sum = rowTotal ? rows.reduce((a, r) => a + (rowTotal(r) || 0), 0) : rows.reduce((a, r) => a + (num(r.amount) || 0), 0);
  return el('div', { class: 'table-wrap' }, el('table', { class: 'tbl lines' },
    el('thead', {}, el('tr', {}, cols.map(([, label, type]) => el('th', { class: type === 'num' ? 'num' : '' }, label)), rowTotal ? el('th', { class: 'num' }, 'Сума') : null, el('th', {}))),
    body,
    el('tfoot', {}, el('tr', {}, el('td', { colspan: cols.length + (rowTotal ? 0 : 0) }, el('button', { class: 'ghost sm', onclick: () => { rows.push(blank()); changed(); redraw(); setTimeout(() => { const ins = body.parentNode.querySelectorAll('tbody tr:last-child input'); if (ins[0]) ins[0].focus(); }, 0); } }, addLabel)),
      rowTotal ? el('td', { class: 'num total strong' }, money(sum)) : null, el('td', {})))));
}

// =====================================================================
// CLIENTS
// =====================================================================
function clientStats(id) {
  const ps = D.projects.filter(p => p.clientId === id && p.status !== 'Отказана');
  const t = ps.reduce((a, p) => { const c = calc(p); a.revenue += c.revenue; a.margin += c.margin; a.net += c.net; return a; }, { revenue: 0, margin: 0, net: 0 });
  const last = ps.map(pDate).filter(Boolean).sort().pop() || '';
  return { orders: ps.length, ...t, last, avg: ps.length ? t.revenue / ps.length : 0 };
}
function renderClients() {
  const q = norm(ui.q);
  const real = realClientIds();
  const nReal = D.clients.filter(c => real.has(c.id)).length, nPot = D.clients.length - nReal;
  const dealsOf = id => D.deals.filter(d => d.clientId === id);
  const list = D.clients.filter(c => (ui.clientGroup === 'all' || (ui.clientGroup === 'real') === real.has(c.id)) && (!ui.clientType || c.type === ui.clientType) &&
    (!q || norm([c.company, c.code, c.sector, ...(c.contacts || []).flatMap(x => [x.name, x.email, x.phone])].join(' ')).includes(q)))
    .map(c => ({ c, s: clientStats(c.id) }))
    .sort((a, b) => b.s.revenue - a.s.revenue || (b.c.updatedAt || 0) - (a.c.updatedAt || 0) || a.c.company.localeCompare(b.c.company, 'bg'));
  const grp = (k, l, n) => el('button', { class: 'chip-btn' + (ui.clientGroup === k ? ' active' : ''), onclick: () => { ui.clientGroup = k; renderClients(); } }, `${l} (${n})`);
  put(app, 
    el('div', { class: 'page-head' }, el('h1', {}, 'Клиенти'),
      el('div', { class: 'tools' },
        el('input', { type: 'search', class: 'search', placeholder: 'Фирма, контакт, имейл…', value: ui.q, oninput: e => { ui.q = e.target.value; clearTimeout(renderClients.t); renderClients.t = setTimeout(() => { renderClients(); const s = $('.search'); s.focus(); s.setSelectionRange(s.value.length, s.value.length); }, 250); } }),
        el('select', { onchange: e => { ui.clientType = e.target.value; renderClients(); } }, el('option', { value: '' }, 'Всички типове'), C_TYPES.map(t => el('option', { value: t, selected: t === ui.clientType }, C_TYPE_LABEL[t]))),
        el('button', { class: 'primary', onclick: () => renderClient(null, { company: '', type: 'Prospect', contacts: [{ name: '', position: '', email: '', phone: '' }], owner: ME.name }) }, '+ Нов клиент'))),
    el('div', { class: 'chips' }, grp('real', 'Реални клиенти', nReal), grp('potential', 'Потенциални', nPot), grp('all', 'Всички', D.clients.length),
      el('span', { class: 'muted small' }, ui.clientGroup === 'real' ? ' Фирми с поне една поръчка.' : ui.clientGroup === 'potential' ? ' Проявили интерес (запитване, оферта, разговор), но още без поръчка.' : '')),
    el('section', { class: 'card' }, el('div', { class: 'table-wrap' }, el('table', { class: 'tbl' },
      el('thead', {}, el('tr', {}, ['Фирма', 'Контакт', 'Статус', 'Поръчки', 'Оборот', 'Чиста печалба', 'Последна поръчка', 'Следващ контакт'].map((h, i) => FIN || ![4, 5].includes(i) ? el('th', { class: [3, 4, 5].includes(i) ? 'num' : '' }, h) : null))),
      el('tbody', {}, list.length ? list.map(({ c, s }) => {
        const ct = (c.contacts || [])[0] || {};
        const nd = c.nextContact ? daysFrom(c.nextContact) : null;
        return el('tr', { class: 'click', onclick: () => go('client/' + c.id) },
          el('td', {}, el('div', { class: 'cell-title' }, c.company), el('div', { class: 'cell-sub' }, [c.code, c.sector].filter(Boolean).join(' · '))),
          el('td', {}, el('div', {}, ct.name || ''), el('div', { class: 'cell-sub' }, ct.email || ct.phone || '')),
          el('td', {}, real.has(c.id) ? el('span', { class: 'badge green' }, s.orders > 1 ? 'Реален · повторен' : 'Реален') : el('span', { class: 'badge amber' }, 'Потенциален'),
            el('div', { class: 'cell-sub' }, [real.has(c.id) ? '' : (dealsOf(c.id).length ? dealsOf(c.id).length + ' сделки' : ''), c.potential ? 'потенциал: ' + (POT_LABEL[c.potential] || c.potential) : ''].filter(Boolean).join(' · '))),
          el('td', { class: 'num' }, s.orders || ''),
          FIN ? el('td', { class: 'num' }, s.revenue ? money0(s.revenue) : '') : null,
          FIN ? el('td', { class: 'num net' }, s.net ? money0(s.net) : '') : null,
          el('td', {}, fmtDate(s.last)),
          el('td', { class: nd !== null && nd <= 0 ? 'bad' : '' }, fmtDate(c.nextContact), c.nextAction ? el('div', { class: 'cell-sub' }, c.nextAction) : null));
      }) : emptyRow(8, 'Няма намерени клиенти.'))))));
}

function renderClient(id, fresh = null) {
  const original = id ? byId('clients', id) : null;
  if (id && !original) { put(app, el('p', { class: 'error' }, 'Клиентът не е намерен.')); return; }
  const c = fresh || clone(original);
  c.contacts = c.contacts || [];
  const changed = () => { dirty = { save: doSave }; showSaveBar(doSave, () => { dirty = null; render(); }); };
  async function doSave() {
    if (!c.company || !c.company.trim()) { toast('Въведете име на фирмата.'); return; }
    try {
      const saved = await saveRecord('clients', c, original);
      dirty = null; removeSaveBar(); toast('Клиентът е запазен.', 'ok');
      if (!id) { lastHash = '#client/' + saved.id; history.replaceState(null, '', lastHash); route.id = saved.id; }
      renderClient(saved.id);
    } catch (err) { if (err.data && err.data.conflict) { dirty = null; renderClient(id); } }
  }
  const s = id ? clientStats(id) : null;
  const INFO = [
    { key: 'company', label: 'Фирма', half: true },
    { key: 'code', label: 'Клиентски код (по желание)', half: true },
    { key: 'type', label: 'Тип клиент', type: 'select', options: C_TYPES.map(t => [t, C_TYPE_LABEL[t]]), half: true },
    { key: 'potential', label: 'Потенциал', type: 'select', options: POTENTIAL.map(t => [t, POT_LABEL[t]]), half: true },
    { key: 'sector', label: 'Сектор', half: true },
    { key: 'website', label: 'Сайт', type: 'link', half: true },
    { key: 'owner', label: 'Отговорник', type: 'select', options: owners, half: true },
    { key: 'driveLink', label: 'Папка в Drive', type: 'link', half: true },
    { key: 'invoiceData', label: 'Данни за фактура (фирма, ЕИК, ДДС №, адрес, МОЛ)', type: 'textarea', rows: 4, half: true },
    { key: 'deliveryData', label: 'Данни за доставка', type: 'textarea', rows: 4, half: true },
  ];
  const DOSSIER = [
    { key: 'occasions', label: 'Поводи, по които подаряват' },
    { key: 'preferences', label: 'Какво харесват / стил', type: 'textarea', rows: 3, half: true },
    { key: 'avoid', label: 'Да се избягва', type: 'textarea', rows: 3, half: true },
    { key: 'budget', label: 'Бюджетен диапазон', half: true },
    { key: 'nextContact', label: 'Следваща дата за контакт', type: 'date', half: true },
    { key: 'nextAction', label: 'Следващо действие' },
    { key: 'notes', label: 'Бележки (срокове, брой, история)', type: 'textarea', rows: 4 },
  ];
  const contactsBox = el('div');
  const drawContacts = () => put(contactsBox, lineTable(c.contacts, [['name', 'Име', 'text'], ['position', 'Позиция', 'text'], ['email', 'Имейл', 'text'], ['phone', 'Телефон', 'text']],
    null, () => ({ name: '', position: '', email: '', phone: '' }), changed, drawContacts, '+ Контакт'));
  drawContacts();
  const deals = id ? D.deals.filter(d => d.clientId === id).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)) : [];
  const projs = id ? D.projects.filter(p => p.clientId === id).sort((a, b) => pDate(b).localeCompare(pDate(a))) : [];
  const stat = (l, v) => el('div', { class: 'kpi small' }, el('div', { class: 'kpi-label' }, l), el('div', { class: 'kpi-value' }, v));
  put(app, 
    el('div', { class: 'crumbs' }, el('a', { href: '#clients' }, '← Клиенти')),
    el('div', { class: 'page-head' }, el('h1', {}, c.company || 'Нов клиент'), id ? (isRealClient(id) ? el('span', { class: 'badge green' }, 'Реален клиент') : el('span', { class: 'badge amber' }, 'Потенциален клиент')) : null),
    s && !FIN ? el('div', { class: 'kpis kpis-3' }, stat('Поръчки', s.orders), stat('Последна поръчка', fmtDate(s.last) || '—')) : null,
    s && FIN ? el('div', { class: 'kpis' }, stat('Поръчки', s.orders), stat('Оборот', money0(s.revenue)), stat('Брутен марж', money0(s.margin)), stat('Чиста печалба', money0(s.net)), stat('Средна поръчка', money0(s.avg)), stat('Последна поръчка', fmtDate(s.last) || '—')) : null,
    el('div', { class: 'client-cols' },
      el('div', {},
        el('section', { class: 'card' }, el('h3', {}, 'Фирма'), grid(INFO, c, changed)),
        el('section', { class: 'card' }, el('h3', {}, 'Контакти'), contactsBox),
        el('section', { class: 'card' }, el('h3', {}, 'Клиентско досие'), grid(DOSSIER, c, changed))),
      el('div', {},
        id && canSee('deals') ? el('section', { class: 'card' }, el('div', { class: 'card-head' }, el('h3', {}, 'Сделки'), el('button', { class: 'secondary sm', onclick: () => openDeal(null, false, { clientId: id, title: c.company + ' – ' }) }, '+ Сделка')),
          deals.length ? el('ul', { class: 'mini' }, deals.map(d => el('li', { class: 'click', onclick: () => openDeal(d) }, el('span', {}, d.title), el('span', {}, statusBadge(d.stage), ' ', num(d.value) ? money0(num(d.value)) : '')))) : el('p', { class: 'muted pad' }, 'Няма сделки.')) : null,
        id && canSee('orders') ? el('section', { class: 'card' }, el('div', { class: 'card-head' }, el('h3', {}, 'Поръчки'), el('button', { class: 'secondary sm', onclick: () => newProject(id) }, '+ Поръчка')),
          projs.length ? el('ul', { class: 'mini' }, projs.map(p => { const k = calc(p); return el('li', { class: 'click', onclick: () => go('order/' + p.id) },
            el('span', {}, p.title, el('div', { class: 'cell-sub' }, fmtDate(pDate(p)) + ' · ' + p.status)),
            FIN ? el('span', { class: 'num' }, money0(k.revenue), el('div', { class: 'cell-sub net' }, 'печалба ' + money0(k.net))) : null); })) : el('p', { class: 'muted pad' }, 'Няма поръчки.')) : null,
        id && canSee('documents') ? docsCard('Документи', d => d.clientId === id, { clientId: id }) : null,
        id ? el('div', { class: 'danger-zone' }, el('span', { class: 'muted small' }, original.updatedBy ? `Последна промяна: ${original.updatedBy}` : ''),
          el('button', { class: 'ghost danger sm', onclick: async () => {
            if (deals.length || projs.length) { toast('Клиентът има сделки или поръчки – изтрийте първо тях.'); return; }
            if (!confirm('Да изтрия ли клиента?')) return;
            try { await deleteRecord('clients', id); dirty = null; go('clients'); } catch (err) { toast(err.message); }
          } }, 'Изтрий клиента')) : null)));
  if (!id) changed();
}

// =====================================================================
// SETTINGS
// =====================================================================
const PRESETS = [
  ['production', 'Производство и склад', 'Поръчки и „За поръчване“ с редакция, документи – преглед. Без цени и печалба.',
    { sections: { dashboard: 'view', orders: 'edit', purchases: 'edit', documents: 'view' }, finance: false, delete: false, ownOnly: false, site: false }],
  ['sales', 'Продажби', 'Сделки и клиенти с редакция, поръчки – преглед, документи. Без себестойност и печалба.',
    { sections: { dashboard: 'view', deals: 'edit', clients: 'edit', orders: 'view', documents: 'edit' }, finance: false, delete: false, ownOnly: false, site: false }],
  ['accounting', 'Счетоводство', 'Фактури и документи с редакция, поръчки и клиенти – преглед, вижда финансите.',
    { sections: { dashboard: 'view', orders: 'view', purchases: 'view', invoices: 'edit', documents: 'edit', clients: 'view' }, finance: true, delete: false, ownOnly: false, site: false }],
  ['viewer', 'Само преглед', 'Вижда поръчките, сделките, клиентите и документите, без да променя. Без финанси.',
    { sections: { dashboard: 'view', deals: 'view', orders: 'view', purchases: 'view', documents: 'view', clients: 'view' }, finance: false, delete: false, ownOnly: false, site: false }],
];
const SEC_HINT = { dashboard: 'обобщение и „Нужно внимание“', deals: 'запитвания и оферти', orders: 'поръчките и компонентите им', purchases: 'какво да се поръча от доставчици', invoices: 'фактури от доставчици (изисква финанси)', documents: 'спецификации, договори, протоколи', clients: 'фирми, контакти, досие' };
const LVL_LABEL = { none: 'Няма', view: 'Преглед', edit: 'Редакция' };
const blankPerms = () => ({ sections: Object.fromEntries(SECTIONS.map(([k]) => [k, 'none'])), finance: false, delete: false, ownOnly: false, site: false });
const presetPerms = key => { const p = blankPerms(), src = PRESETS.find(x => x[0] === key)[3]; Object.assign(p.sections, src.sections); for (const k of ['finance', 'delete', 'ownOnly', 'site']) p[k] = src[k]; return p; };
function accessSummary(u) {
  if (u.role === 'admin') return 'администратор – пълен достъп и управление на потребители';
  if (!u.limited || !u.perms) return 'пълен достъп (партньор)';
  const p = u.perms;
  const parts = SECTIONS.filter(([k]) => p.sections[k] !== 'none').map(([k, l]) => `${l}${p.sections[k] === 'edit' ? '' : ' (преглед)'}`);
  return (parts.length ? parts.join(', ') : 'няма достъп до раздели') + (p.finance ? ' · вижда финансите' : ' · без цени и печалба') + (p.ownOnly ? ' · само своите поръчки' : '');
}

function permsEditor(state) {
  // state: { mode: 'full' | 'limited' | 'admin', perms }
  const box = el('div', { class: 'perm-editor' });
  const draw = () => {
    const p = state.perms;
    const radio = (mode, label, sub) => el('label', { class: 'perm-mode' + (state.mode === mode ? ' on' : '') },
      el('input', { type: 'radio', name: 'pm', checked: state.mode === mode, onchange: () => { state.mode = mode; draw(); } }),
      el('span', {}, el('strong', {}, label), el('div', { class: 'muted small' }, sub)));
    put(box,
      el('div', { class: 'perm-modes' },
        radio('limited', 'Ограничени права', 'за служители – избирате точно какво вижда'),
        radio('full', 'Пълен достъп', 'като партньор – вижда и променя всичко'),
        radio('admin', 'Администратор', 'пълен достъп + управлява потребителите')),
      state.mode !== 'limited' ? null : [
        el('div', { class: 'perm-presets' }, el('span', { class: 'muted small' }, 'Готови профили:'),
          PRESETS.map(([k, l, d]) => el('button', { type: 'button', class: 'chip-btn', title: d, onclick: () => { state.perms = presetPerms(k); draw(); } }, l))),
        el('table', { class: 'tbl perm-tbl' },
          el('thead', {}, el('tr', {}, el('th', {}, 'Раздел'), ['none', 'view', 'edit'].map(v => el('th', { class: 'center' }, LVL_LABEL[v])))),
          el('tbody', {}, SECTIONS.map(([k, l]) => {
            const lock = (k === 'invoices' && !p.finance);
            const opts = k === 'dashboard' ? ['none', 'view'] : ['none', 'view', 'edit'];
            return el('tr', { class: lock ? 'muted' : '' },
              el('td', {}, el('strong', {}, l), el('div', { class: 'cell-sub' }, SEC_HINT[k])),
              ['none', 'view', 'edit'].map(v => el('td', { class: 'center' }, opts.includes(v) ? el('input', { type: 'radio', name: 'sec-' + k, checked: (lock ? 'none' : p.sections[k] || 'none') === v, disabled: lock && v !== 'none',
                onchange: () => { p.sections[k] = v; } }) : null)));
          }))),
        el('div', { class: 'perm-flags' },
          el('label', {}, el('input', { type: 'checkbox', checked: p.finance, onchange: e => { p.finance = e.target.checked; if (!p.finance) p.sections.invoices = 'none'; draw(); } }), ' ', el('strong', {}, 'Вижда финансите'), el('span', { class: 'muted small' }, ' – цени към клиента, покупни цени, марж, чиста печалба, плащания, фактури и банкови документи')),
          el('label', {}, el('input', { type: 'checkbox', checked: p.ownOnly, onchange: e => { p.ownOnly = e.target.checked; } }), ' ', el('strong', {}, 'Само своите поръчки и сделки'), el('span', { class: 'muted small' }, ' – вижда само тези, на които е „Отговорник“')),
          el('label', {}, el('input', { type: 'checkbox', checked: p.delete, onchange: e => { p.delete = e.target.checked; } }), ' ', el('strong', {}, 'Може да изтрива'), el('span', { class: 'muted small' }, ' – записи в разделите, които редактира')),
          el('label', {}, el('input', { type: 'checkbox', checked: p.site, onchange: e => { p.site = e.target.checked; } }), ' ', el('strong', {}, 'Съдържание на сайта'), el('span', { class: 'muted small' }, ' – каталози, продукти, запитвания и настройки на darinero.com')))]);
  };
  draw();
  return box;
}
const accessPayload = state => state.mode === 'limited' ? { role: 'user', access: state.perms } : { role: state.mode === 'admin' ? 'admin' : 'user', access: 'full' };

function openPerms(u) {
  const state = { mode: u.role === 'admin' ? 'admin' : (u.limited ? 'limited' : 'full'), perms: u.limited && u.perms ? clone(u.perms) : presetPerms('production') };
  const dlg = el('dialog', { class: 'modal' });
  const close = () => { dlg.close(); dlg.remove(); };
  put(dlg,
    el('div', { class: 'modal-head' }, el('h2', {}, `Права на ${u.name}`), el('button', { class: 'ghost sm', onclick: close }, '✕')),
    el('div', { class: 'modal-body' }, permsEditor(state), el('p', { class: 'muted small' }, 'Промените важат от следващото зареждане на страницата при потребителя.')),
    el('div', { class: 'modal-foot' }, el('span', { class: 'spacer' }), el('button', { class: 'ghost', onclick: close }, 'Откажи'),
      el('button', { class: 'primary', onclick: async () => {
        try { USERS = (await api('user-save', Object.assign({ id: u.id }, accessPayload(state)))).users; close(); toast('Правата са запазени.', 'ok'); renderSettings(); } catch (err) { toast(err.message); }
      } }, 'Запази правата')));
  document.body.append(dlg);
  dlg.showModal();
}

function passwordCard() {
  const f = { current: '', next: '', repeat: '' };
  const inp = (key, label, ac) => el('div', { class: 'field half' }, el('label', {}, label), el('input', { type: 'password', autocomplete: ac, oninput: e => { f[key] = e.target.value; } }));
  return el('section', { class: 'card' }, el('h3', {}, 'Смяна на паролата'),
    el('form', { class: 'grid', onsubmit: async e => {
      e.preventDefault();
      if (f.next !== f.repeat) { toast('Новите пароли не съвпадат.'); return; }
      try { await api('password', { current: f.current, new: f.next }, '/admin/api.php'); toast('Паролата е сменена.', 'ok'); e.target.reset(); } catch (err) { toast(err.message); }
    } },
      el('div', { class: 'field' }, el('label', {}, 'Текуща парола'), el('input', { type: 'password', autocomplete: 'current-password', oninput: e => { f.current = e.target.value; } })),
      inp('next', 'Нова парола (поне 10 символа)', 'new-password'), inp('repeat', 'Повторете новата парола', 'new-password'),
      el('div', { class: 'field' }, el('button', { class: 'primary' }, 'Смени паролата'))));
}

function renderSettings() {
  if (!isAdmin()) {
    const me = USERS.find(u => u.id === ME.id) || ME;
    put(app, el('div', { class: 'page-head' }, el('h1', {}, 'Профил')),
      el('div', { class: 'client-cols' },
        el('div', {}, el('section', { class: 'card' }, el('h3', {}, ME.name), el('p', { class: 'muted' }, 'Потребител: ' + ME.id),
          el('p', {}, 'Достъп: ', SECTIONS.filter(([k]) => canSee(k)).map(([k, l]) => `${l}${canEdit(k) ? '' : ' (преглед)'}`).join(', ') || 'няма'),
          el('p', { class: 'muted small' }, 'Ако ви трябва достъп до още раздели, обърнете се към администратора.')), passwordCard()),
        el('div', {})));
    void me;
    return;
  }
  const s = Object.assign({ corpTax: 10, divTax: 5 }, D.settings);
  const taxForm = el('section', { class: 'card' }, el('h3', {}, 'Данъци за изчисляване на чистата печалба'),
    el('p', { class: 'muted small' }, 'Чиста печалба = брутен марж − корпоративен данък − дивидентен данък върху остатъка. Всички суми в панела са без ДДС.'),
    grid([{ key: 'corpTax', label: 'Корпоративен данък (%)', type: 'number', half: true }, { key: 'divTax', label: 'Дивидентен данък (%)', type: 'number', half: true }], s),
    el('div', { class: 'pad' }, el('button', { class: 'secondary', onclick: async () => {
      try { const r = await api('settings', { corpTax: num(s.corpTax), divTax: num(s.divTax) }); D.settings = r.settings; toast('Запазено.', 'ok'); } catch (err) { toast(err.message); }
    } }, 'Запази')));

  const form = { id: '', name: '', password: '', repeat: '' };
  const newAccess = { mode: 'limited', perms: presetPerms('production') };
  const usersBox = el('section', { class: 'card' }, el('h3', {}, 'Потребители и права'),
    el('p', { class: 'muted small' }, 'Всеки влиза със свое име и парола и вижда само разделите, които сте му разрешили. На служителите можете да скриете цените, себестойността и печалбата.'),
    el('table', { class: 'tbl' }, el('tbody', {}, USERS.map(u => el('tr', {},
      el('td', {}, el('strong', {}, u.name), el('div', { class: 'cell-sub' }, 'потребител: ' + u.id), el('div', { class: 'cell-sub' }, accessSummary(u))),
      el('td', { class: 'num nowrap' },
        u.id !== ME.id ? el('button', { class: 'secondary sm', onclick: () => openPerms(u) }, 'Права') : null, ' ',
        el('button', { class: 'ghost sm', onclick: async () => {
          const pw = prompt(`Нова парола за ${u.name} (поне 10 символа):`);
          if (!pw) return;
          try { await api('user-save', { id: u.id, password: pw }); toast('Паролата е сменена.', 'ok'); } catch (err) { toast(err.message); }
        } }, 'Нова парола'),
        u.id !== ME.id ? el('button', { class: 'ghost sm danger', onclick: async () => {
          if (!confirm(`Да изтрия ли достъпа на ${u.name}?`)) return;
          try { USERS = (await api('user-delete', { id: u.id })).users; renderSettings(); } catch (err) { toast(err.message); }
        } }, 'Изтрий') : null))))),
    el('form', { class: 'grid add-user', onsubmit: async e => {
      e.preventDefault();
      if (form.password !== form.repeat) { toast('Паролите не съвпадат.'); return; }
      try { USERS = (await api('user-save', Object.assign({ id: form.id, name: form.name, password: form.password }, accessPayload(newAccess)))).users; toast('Потребителят е добавен.', 'ok'); renderSettings(); } catch (err) { toast(err.message); }
    } },
      el('h4', { class: 'field' }, 'Добави потребител'),
      fld({ key: 'name', label: 'Име (напр. Иван Петров)', half: true }, form),
      fld({ key: 'id', label: 'Потребителско име за вход (напр. ivan)', half: true }, form),
      el('div', { class: 'field half' }, el('label', {}, 'Парола (поне 10 символа)'), el('input', { type: 'password', autocomplete: 'new-password', oninput: e => { form.password = e.target.value; } })),
      el('div', { class: 'field half' }, el('label', {}, 'Повторете паролата'), el('input', { type: 'password', autocomplete: 'new-password', oninput: e => { form.repeat = e.target.value; } })),
      el('div', { class: 'field' }, el('label', {}, 'Какво може да вижда и прави'), permsEditor(newAccess)),
      el('div', { class: 'field' }, el('button', { class: 'primary' }, 'Добави потребителя'))));

  const log = (D.log || []).slice(-150).reverse();
  put(app, el('div', { class: 'page-head' }, el('h1', {}, 'Настройки')),
    el('div', { class: 'client-cols' },
      el('div', {}, usersBox, taxForm, passwordCard()),
      el('section', { class: 'card' }, el('h3', {}, 'История на промените'),
        el('ul', { class: 'log' }, log.map(l => el('li', {}, el('strong', {}, l.by), ' ', l.what, ' ', l.type ? (CRM_LABEL[l.type] || '') + ' ' : '', l.title || '',
          el('div', { class: 'muted small' }, new Date(l.at).toLocaleString('bg-BG'))))))));
}
const CRM_LABEL = { clients: 'клиент', deals: 'сделка', projects: 'поръчка', invoices: 'фактура', documents: 'документ' };

// =====================================================================
// DOCUMENTS – specifications, contracts, invoices… stored on the server
// =====================================================================
const DOC_KINDS = ['Спецификация', 'Оферта', 'Договор', 'Проформа', 'Изходяща фактура', 'Входяща фактура', 'Приемо-предавателен протокол', 'Банково извлечение', 'Друго'];
const DOC_KIND_CLS = { 'Спецификация': 'blue', 'Оферта': 'violet', 'Договор': 'green', 'Проформа': 'amber', 'Изходяща фактура': 'green', 'Входяща фактура': 'amber', 'Приемо-предавателен протокол': 'grey', 'Банково извлечение': 'grey' };
const docUrl = (d, dl) => '/admin/crm-file.php?f=' + encodeURIComponent(d.file.stored) + '&n=' + encodeURIComponent(d.file.name || d.title || 'document') + (dl ? '&dl=1' : '');
const canView = d => d.file && ['pdf', 'jpg', 'jpeg', 'png', 'webp', 'gif', 'txt'].includes(d.file.ext);
const fileSize = n => !n ? '' : n > 1048576 ? (n / 1048576).toFixed(1).replace('.', ',') + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB';
const docsFor = pred => (D.documents || []).filter(pred).sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')) || (b.createdAt || 0) - (a.createdAt || 0));
const docIcon = d => ({ pdf: '📄', jpg: '🖼', jpeg: '🖼', png: '🖼', webp: '🖼', gif: '🖼', doc: '📝', docx: '📝', odt: '📝', xls: '📊', xlsx: '📊', ods: '📊', csv: '📊', zip: '🗜', gdoc: '📝' }[(d.file && d.file.ext) || d.ext] || '📎');
const driveView = d => 'https://drive.google.com/file/d/' + encodeURIComponent(d.driveId) + '/view';
const driveDl = d => d.ext === 'gdoc' ? 'https://docs.google.com/document/d/' + encodeURIComponent(d.driveId) + '/export?format=pdf' : 'https://drive.usercontent.google.com/download?id=' + encodeURIComponent(d.driveId) + '&export=download&authuser=0';

function docActions(d) {
  if (!d.file) return d.driveId ? el('span', { class: 'doc-actions' },
    el('a', { class: 'btn ghost sm', href: driveView(d), target: '_blank', rel: 'noopener', title: 'Отвори в Google Drive', onclick: e => e.stopPropagation() }, '👁 Преглед'),
    el('a', { class: 'btn secondary sm', href: driveDl(d), target: '_blank', rel: 'noopener', title: 'Изтегли от Google Drive', onclick: e => e.stopPropagation() }, '⬇ Изтегли')) : null;
  return el('span', { class: 'doc-actions' },
    canView(d) ? el('a', { class: 'btn ghost sm', href: docUrl(d), target: '_blank', rel: 'noopener', title: 'Преглед в нов раздел', onclick: e => e.stopPropagation() }, '👁 Преглед') : null,
    el('a', { class: 'btn secondary sm', href: docUrl(d, true), title: 'Изтегли', onclick: e => e.stopPropagation() }, '⬇ Изтегли'));
}
function docRow(d, opts = {}) {
  const proj = d.projectId && byId('projects', d.projectId);
  return el('li', { class: 'doc-row' },
    el('span', { class: 'doc-icon' }, docIcon(d)),
    el('span', { class: 'doc-main click', onclick: () => openDocEdit(d) },
      el('div', { class: 'cell-title' }, d.title || (d.file && d.file.name) || 'Документ'),
      el('div', { class: 'cell-sub' }, [d.kind, d.number ? '№ ' + d.number : '', fmtDate(d.date), !opts.hideProject && proj ? proj.title : '', !opts.hideProject && !proj && d.clientId ? clientName(d.clientId) : '', fileSize(d.file && d.file.size)].filter(Boolean).join(' · '))),
    docActions(d));
}
function docsCard(title, pred, preset, opts = {}) {
  const list = docsFor(pred);
  return el('section', { class: 'card' },
    el('div', { class: 'card-head' }, el('h3', {}, title, list.length ? el('span', { class: 'muted small' }, ` (${list.length})`) : null),
      canEdit('documents') ? el('button', { class: 'secondary sm', onclick: () => { if (dirty) { toast('Първо запазете промените.'); return; } openDocUpload(preset); } }, '+ Качи документ') : null),
    list.length ? el('ul', { class: 'docs' }, list.map(d => docRow(d, opts))) : el('p', { class: 'muted pad' }, opts.empty || 'Още няма качени документи.'));
}

async function uploadFile(file) {
  const fd = new FormData(); fd.append('file', file);
  const res = await fetch('/admin/crm-api.php?action=upload-doc', { method: 'POST', credentials: 'same-origin', headers: { 'X-CSRF': window.CSRF }, body: fd });
  const json = await res.json().catch(() => ({ ok: false, error: res.status === 413 ? 'Файлът е твърде голям за сървъра.' : 'Неочакван отговор от сървъра.' }));
  if (!json.ok) throw new Error(`${file.name}: ${json.error || 'грешка'}`);
  return json.file;
}

function docMetaFields(d) {
  const projects = [...D.projects].sort((a, b) => pDate(b).localeCompare(pDate(a)));
  return grid([
    { key: 'kind', label: 'Вид документ', type: 'select', options: DOC_KINDS, empty: false, half: true },
    { key: 'date', label: 'Дата на документа', type: 'date', half: true },
    { key: 'number', label: 'Номер (на фактура, договор…)', half: true },
    { key: 'supplier', label: 'Доставчик / издател (за входящи)', list: knownSuppliers(), half: true },
    { key: 'clientId', label: 'Клиент', type: 'select', options: () => [...D.clients].sort((a, b) => a.company.localeCompare(b.company, 'bg')).map(c => [c.id, c.company]), emptyLabel: '— без клиент (общ документ) —', half: true },
    { key: 'projectId', label: 'Поръчка', type: 'select', options: () => projects.map(p => [p.id, p.title]), emptyLabel: '— без поръчка —', half: true },
    { key: 'notes', label: 'Бележка', type: 'textarea', rows: 2 },
  ], d, k => { if (k === 'projectId' && d.projectId) { const p = byId('projects', d.projectId); if (p && p.clientId) d.clientId = p.clientId; } });
}

function openDocUpload(preset = {}) {
  const meta = Object.assign({ kind: 'Спецификация', date: todayISO(), clientId: '', projectId: '' }, preset);
  if (meta.projectId && !meta.clientId) { const p = byId('projects', meta.projectId); if (p) meta.clientId = p.clientId || ''; }
  let files = [];
  const dlg = el('dialog', { class: 'modal' });
  const close = () => { dlg.close(); dlg.remove(); };
  const list = el('ul', { class: 'docs' });
  const drawFiles = () => put(list, files.map((f, i) => el('li', { class: 'doc-row' }, el('span', { class: 'doc-icon' }, '📎'), el('span', { class: 'doc-main' }, el('div', { class: 'cell-title' }, f.name), el('div', { class: 'cell-sub' }, fileSize(f.size))),
    el('button', { class: 'ghost sm', onclick: () => { files.splice(i, 1); drawFiles(); } }, '✕'))));
  const input = el('input', { type: 'file', multiple: true, hidden: true, accept: '.pdf,.jpg,.jpeg,.png,.webp,.gif,.doc,.docx,.xls,.xlsx,.odt,.ods,.txt,.csv,.zip,.eml', onchange: e => { files.push(...e.target.files); e.target.value = ''; drawFiles(); } });
  const drop = el('div', { class: 'dropzone', onclick: () => input.click() }, el('strong', {}, 'Пуснете файловете тук'), el('span', { class: 'muted' }, 'или натиснете, за да изберете (PDF, снимки, Word, Excel – до 40 MB)'));
  drop.addEventListener('dragover', e => { e.preventDefault(); drop.classList.add('over'); });
  drop.addEventListener('dragleave', () => drop.classList.remove('over'));
  drop.addEventListener('drop', e => { e.preventDefault(); drop.classList.remove('over'); files.push(...e.dataTransfer.files); drawFiles(); });
  const btn = el('button', { class: 'primary', onclick: async () => {
    if (!files.length) { toast('Изберете поне един файл.'); return; }
    btn.disabled = true;
    let ok = 0;
    for (const f of files) {
      btn.textContent = `Качване ${ok + 1} от ${files.length}…`;
      try {
        const file = await uploadFile(f);
        await saveRecord('documents', Object.assign({}, meta, { title: f.name.replace(/\.[^.]+$/, ''), file }), null);
        ok++;
      } catch (err) { toast(err.message); }
    }
    close();
    if (ok) toast(ok === 1 ? 'Документът е качен.' : `Качени са ${ok} документа.`, 'ok');
    render();
  } }, 'Качи');
  put(dlg,
    el('div', { class: 'modal-head' }, el('h2', {}, 'Качване на документи'), el('button', { class: 'ghost sm', onclick: close }, '✕')),
    el('div', { class: 'modal-body' }, drop, input, list, docMetaFields(meta)),
    el('div', { class: 'modal-foot' }, el('span', { class: 'spacer' }), el('button', { class: 'ghost', onclick: close }, 'Откажи'), btn));
  document.body.append(dlg);
  dlg.showModal();
}

function openDocEdit(doc) {
  const original = doc, d = clone(doc);
  const dlg = el('dialog', { class: 'modal' });
  const close = () => { dlg.close(); dlg.remove(); };
  put(dlg,
    el('div', { class: 'modal-head' }, el('h2', {}, 'Документ'), el('button', { class: 'ghost sm', onclick: close }, '✕')),
    el('div', { class: 'modal-body' },
      el('div', { class: 'doc-preview-head' }, el('span', { class: 'doc-icon big' }, docIcon(d)),
        el('div', {}, el('div', { class: 'cell-title' }, d.file ? d.file.name : (d.title || '')), el('div', { class: 'cell-sub' }, [fileSize(d.file && d.file.size), d.createdBy ? 'качен от ' + d.createdBy : '', d.driveId ? (d.file ? 'копие от Google Drive' : 'файлът е в Google Drive') : ''].filter(Boolean).join(' · '))),
        el('span', { class: 'spacer' }), docActions(d)),
      canView(d) && d.file.ext === 'pdf' ? el('iframe', { class: 'doc-frame', src: docUrl(d), title: 'Преглед' }) : null,
      !d.file && d.driveId ? el('iframe', { class: 'doc-frame', src: 'https://drive.google.com/file/d/' + encodeURIComponent(d.driveId) + '/preview', title: 'Преглед', allow: 'autoplay' }) : null,
      canView(d) && d.file.ext !== 'pdf' && d.file.ext !== 'txt' ? el('img', { class: 'doc-img', src: docUrl(d), alt: d.title || '' }) : null,
      grid([{ key: 'title', label: 'Име на документа' }], d), docMetaFields(d)),
    el('div', { class: 'modal-foot' },
      el('button', { class: 'ghost danger', onclick: async () => {
        if (!confirm('Да изтрия ли документа? Файлът ще бъде премахнат от сайта.')) return;
        try { await deleteRecord('documents', doc.id); close(); render(); toast('Документът е изтрит.', 'ok'); } catch (err) { toast(err.message); }
      } }, 'Изтрий'),
      el('span', { class: 'spacer' }),
      el('button', { class: 'ghost', onclick: close }, 'Затвори'),
      el('button', { class: 'primary', onclick: async () => { try { await saveRecord('documents', d, original); close(); toast('Запазено.', 'ok'); render(); } catch { /* toast shown */ } } }, 'Запази')));
  document.body.append(dlg);
  dlg.showModal();
}

function renderDocuments() {
  const q = norm(ui.q);
  const all = D.documents || [];
  const list = docsFor(d => (!ui.docKind || d.kind === ui.docKind) && (!ui.docClient || d.clientId === ui.docClient)
    && (!q || norm([d.title, d.number, d.supplier, d.notes, d.file && d.file.name, clientName(d.clientId), (byId('projects', d.projectId) || {}).title].join(' ')).includes(q)));
  const counts = {}; all.forEach(d => { counts[d.kind] = (counts[d.kind] || 0) + 1; });
  const clientsWithDocs = [...new Set(all.map(d => d.clientId).filter(Boolean))].map(id => byId('clients', id)).filter(Boolean).sort((a, b) => a.company.localeCompare(b.company, 'bg'));
  put(app,
    el('div', { class: 'page-head' }, el('h1', {}, 'Документи'),
      el('div', { class: 'tools' },
        el('input', { type: 'search', class: 'search', placeholder: 'Име, номер, клиент, доставчик…', value: ui.q, oninput: e => { ui.q = e.target.value; clearTimeout(renderDocuments.t); renderDocuments.t = setTimeout(() => { renderDocuments(); const s = $('.search'); s.focus(); s.setSelectionRange(s.value.length, s.value.length); }, 250); } }),
        el('select', { onchange: e => { ui.docClient = e.target.value; renderDocuments(); } }, el('option', { value: '' }, 'Всички клиенти'), clientsWithDocs.map(c => el('option', { value: c.id, selected: c.id === ui.docClient }, c.company))),
        el('button', { class: 'primary', onclick: () => openDocUpload({}) }, '+ Качи документи'))),
    el('div', { class: 'chips' }, el('button', { class: 'chip-btn' + (!ui.docKind ? ' active' : ''), onclick: () => { ui.docKind = ''; renderDocuments(); } }, `Всички (${all.length})`),
      DOC_KINDS.filter(k => counts[k]).map(k => el('button', { class: 'chip-btn' + (ui.docKind === k ? ' active' : ''), onclick: () => { ui.docKind = k; renderDocuments(); } }, `${k} (${counts[k]})`))),
    el('section', { class: 'card' }, el('div', { class: 'table-wrap' }, el('table', { class: 'tbl docs-tbl' },
      el('thead', {}, el('tr', {}, ['Документ', 'Вид', 'Клиент / поръчка', 'Дата', 'Размер', ''].map((h, i) => el('th', { class: i === 4 ? 'num' : '' }, h)))),
      el('tbody', {}, list.length ? list.map(d => {
        const proj = d.projectId && byId('projects', d.projectId);
        return el('tr', { class: 'click', onclick: () => openDocEdit(d) },
          el('td', {}, el('div', { class: 'cell-title' }, docIcon(d), ' ', d.title || (d.file && d.file.name)), el('div', { class: 'cell-sub' }, [d.number ? '№ ' + d.number : '', d.supplier].filter(Boolean).join(' · '))),
          el('td', {}, el('span', { class: 'badge ' + (DOC_KIND_CLS[d.kind] || 'grey') }, d.kind || 'Друго')),
          el('td', {}, proj ? el('a', { href: '#order/' + proj.id, onclick: e => e.stopPropagation() }, proj.title) : d.clientId ? el('a', { href: '#client/' + d.clientId, onclick: e => e.stopPropagation() }, clientName(d.clientId)) : el('span', { class: 'muted' }, 'общ документ')),
          el('td', { class: 'nowrap' }, fmtDate(d.date)),
          el('td', { class: 'num muted' }, fileSize(d.file && d.file.size)),
          el('td', { class: 'num nowrap' }, docActions(d)));
      }) : emptyRow(6, all.length ? 'Няма документи по този филтър.' : 'Още няма качени документи.'))))));
}

function invDocsBox(inv, closeInv) {
  const list = docsFor(d => d.invoiceId === inv.id);
  const pid = ((inv.lines || []).find(l => l.projectId) || {}).projectId || '';
  return el('div', { class: 'inv-docs' },
    el('div', { class: 'card-head' }, el('h4', {}, 'Файл на фактурата'),
      el('button', { class: 'secondary sm', onclick: () => { closeInv(); openDocUpload({ kind: 'Входяща фактура', invoiceId: inv.id, supplier: inv.supplier, number: inv.number, date: inv.date, projectId: pid }); } }, '+ Прикачи PDF / снимка')),
    list.length ? el('ul', { class: 'docs' }, list.map(d => docRow(d))) : el('p', { class: 'muted small' }, 'Още няма прикачен файл.'));
}


// =====================================================================
// PURCHASES – what still has to be ordered, by supplier
// =====================================================================
const newCid = () => 'k' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
function ensureCids(p) { for (const k of p.components || []) if (!k.cid) k.cid = newCid(); return p; }
const P_OPEN = p => !['Доставено', 'Приключено', 'Отказана'].includes(p.status);
const isTransport = k => /^транспорт/i.test((k.name || '').trim());
const TODO_ST = ['', 'Предстои', 'Проблем'];
function purchaseRows() {
  const rows = [];
  for (const p of D.projects.filter(P_OPEN)) (p.components || []).forEach((k, i) => { if ((k.name || '').trim() && !isTransport(k)) rows.push({ p, k, i }); });
  return rows;
}
async function setCompStatus(p, i, status) {
  const draft = ensureCids(clone(p));
  draft.components[i].status = status;
  try { await saveRecord('projects', draft, p); toast(`„${draft.components[i].name}“ → ${status}`, 'ok'); } catch { /* toast shown */ }
  renderPurchases();
}
function renderPurchases() {
  const rows = purchaseRows();
  const todo = rows.filter(r => TODO_ST.includes(r.k.status || ''));
  const ordered = rows.filter(r => r.k.status === 'Поръчано');
  const sumOf = list => list.reduce((a, r) => a + (num(r.k.qty) || 0) * (num(r.k.unitCost) || 0), 0);
  const table = (list, kind) => {
    const groups = {};
    list.forEach(r => { const s = (r.k.supplier || '').trim() || '— без доставчик —'; (groups[s] = groups[s] || []).push(r); });
    const names = Object.keys(groups).sort((a, b) => a.startsWith('—') - b.startsWith('—') || a.localeCompare(b, 'bg'));
    if (!names.length) return el('p', { class: 'muted pad' }, kind === 'todo' ? 'Всичко е поръчано. 🎉' : 'Няма поръчани позиции, които чакат доставка.');
    return el('div', { class: 'table-wrap' }, el('table', { class: 'tbl' },
      el('thead', {}, el('tr', {}, ['Компонент', 'За поръчка', 'Брой', 'Цена / бр.', 'Сума', ''].map((h, i) => FIN || ![3, 4].includes(i) ? el('th', { class: [2, 3, 4].includes(i) ? 'num' : '' }, h) : null))),
      names.map(s => el('tbody', {},
        el('tr', { class: 'group-row' }, el('td', { colspan: FIN ? 4 : 3 }, s, el('span', { class: 'muted small' }, ` · ${groups[s].length} поз.`)), FIN ? el('td', { class: 'num' }, sumOf(groups[s]) ? money(sumOf(groups[s])) : '') : null, el('td', {})),
        groups[s].sort((a, b) => (isISO(a.p.deadline) ? a.p.deadline : '9999').localeCompare(isISO(b.p.deadline) ? b.p.deadline : '9999')).map(({ p, k, i }) => {
          const dl = isISO(p.deadline) ? daysFrom(p.deadline) : null;
          return el('tr', {},
            el('td', {}, el('div', { class: 'cell-title' }, k.name, k.status === 'Проблем' ? el('span', { class: 'badge red' }, ' проблем') : null), k.note ? el('div', { class: 'cell-sub' }, k.note) : null),
            el('td', {}, el('a', { href: '#order/' + p.id }, p.title), el('div', { class: 'cell-sub ' + (dl !== null && dl <= 7 ? 'bad' : '') }, isISO(p.deadline) ? 'срок ' + fmtDate(p.deadline) : clientName(p.clientId))),
            el('td', { class: 'num' }, k.qty ?? ''),
            FIN ? el('td', { class: 'num' }, num(k.unitCost) === null ? el('span', { class: 'muted' }, 'без цена') : money(num(k.unitCost))) : null,
            FIN ? el('td', { class: 'num' }, num(k.unitCost) === null ? '' : money((num(k.qty) || 0) * num(k.unitCost))) : null,
            el('td', { class: 'num nowrap' },
              kind === 'todo' ? el('button', { class: 'secondary sm', onclick: () => setCompStatus(p, i, 'Поръчано') }, 'Поръчано') : null, ' ',
              el('button', { class: 'ghost sm', onclick: () => setCompStatus(p, i, 'Получено') }, 'Получено')));
        })))));
  };
  const noSupplier = todo.filter(r => !(r.k.supplier || '').trim()).length;
  const noPrice = todo.filter(r => num(r.k.unitCost) === null).length;
  put(app,
    el('div', { class: 'page-head' }, el('h1', {}, 'За поръчване'),
      el('div', { class: 'tools' }, FIN && canEdit('invoices') ? el('button', { class: 'primary', onclick: () => openInvoice(null) }, '+ Въведи фактура от доставчик') : null)),
    el('div', { class: 'kpis kpis-3' },
      el('div', { class: 'kpi accent' }, el('div', { class: 'kpi-label' }, 'Предстои да се поръча'), el('div', { class: 'kpi-value' }, String(todo.length)), el('div', { class: 'kpi-sub' }, FIN && sumOf(todo) ? 'ориентировъчно ' + money0(sumOf(todo)) : 'позиции')),
      el('div', { class: 'kpi' }, el('div', { class: 'kpi-label' }, 'Поръчано, чака доставка'), el('div', { class: 'kpi-value' }, String(ordered.length)), el('div', { class: 'kpi-sub' }, FIN && sumOf(ordered) ? money0(sumOf(ordered)) : 'позиции')),
      el('div', { class: 'kpi' }, el('div', { class: 'kpi-label' }, 'Липсва информация'), el('div', { class: 'kpi-value' }, String(noSupplier + (FIN ? noPrice : 0))), el('div', { class: 'kpi-sub' }, FIN ? `${noSupplier} без доставчик · ${noPrice} без цена` : `${noSupplier} без доставчик`))),
    el('p', { class: 'muted small' }, 'Тук са компонентите от всички активни поръчки. Бутонът „Поръчано“ мести реда долу; „Получено“ го маха от списъка. Когато дойде фактура – въведете я и цената се попълва автоматично в поръчката.'),
    el('section', { class: 'card' }, el('h3', {}, 'Предстои да се поръча (по доставчик)'), table(todo, 'todo')),
    el('section', { class: 'card' }, el('h3', {}, 'Поръчано – чака доставка'), table(ordered, 'ordered')));
}

// =====================================================================
// SUPPLIER INVOICES
// =====================================================================
const PAY_METHODS = ['Превод по сметка', 'В брой', 'Карта', 'Наложен платеж'];
const knownSuppliers = () => [...new Set([...(D.invoices || []).map(f => f.supplier), ...D.projects.flatMap(x => (x.components || []).map(k => k.supplier))].filter(Boolean))].sort((a, b) => a.localeCompare(b, 'bg'));
function invCalc(f) {
  const base = (f.lines || []).reduce((a, l) => a + (num(l.qty) || 0) * (num(l.price) || 0), 0);
  const rate = num(f.vatRate) ?? 20;
  const vat = Math.round(base * rate) / 100;
  return { base, vat, total: base + vat };
}
const invTitle = f => `${f.supplier || 'Доставчик'} – ф-ра ${f.number || ''}`;

function renderInvoices() {
  const invs = D.invoices || [];
  const months = [...new Set(invs.map(f => String(f.date || '').slice(0, 7)).filter(Boolean))].sort().reverse();
  const q = norm(ui.q);
  const list = invs.filter(f => (!ui.invMonth || String(f.date || '').startsWith(ui.invMonth)) && (!ui.invUnpaid || !f.paid)
    && (!q || norm([f.supplier, f.number, f.notes, ...(f.lines || []).map(l => l.name + ' ' + ((byId('projects', l.projectId) || {}).title || ''))].join(' ')).includes(q)))
    .sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
  const tot = list.reduce((t, f) => { const c = invCalc(f); t.base += c.base; t.vat += c.vat; t.total += c.total; if (!f.paid) t.unpaid += c.total; return t; }, { base: 0, vat: 0, total: 0, unpaid: 0 });
  put(app,
    el('div', { class: 'page-head' }, el('h1', {}, 'Фактури от доставчици'),
      el('div', { class: 'tools' },
        el('input', { type: 'search', class: 'search', placeholder: 'Доставчик, №, продукт, поръчка…', value: ui.q, oninput: e => { ui.q = e.target.value; clearTimeout(renderInvoices.t); renderInvoices.t = setTimeout(() => { renderInvoices(); const s = $('.search'); s.focus(); s.setSelectionRange(s.value.length, s.value.length); }, 250); } }),
        el('select', { onchange: e => { ui.invMonth = e.target.value; renderInvoices(); } }, el('option', { value: '' }, 'Всички месеци'), months.map(m => el('option', { value: m, selected: m === ui.invMonth }, MONTHS[+m.slice(5, 7) - 1] + ' ' + m.slice(0, 4)))),
        el('label', { class: 'inline-check' }, el('input', { type: 'checkbox', checked: !!ui.invUnpaid, onchange: e => { ui.invUnpaid = e.target.checked; renderInvoices(); } }), ' само неплатени'),
        el('button', { class: 'primary', onclick: () => openInvoice(null) }, '+ Нова фактура'))),
    el('section', { class: 'card' }, el('div', { class: 'table-wrap' }, el('table', { class: 'tbl' },
      el('thead', {}, el('tr', {}, ['Дата', 'Доставчик / №', 'За поръчка', 'Без ДДС', 'ДДС', 'Общо', 'Плащане'].map((h, i) => el('th', { class: [3, 4, 5].includes(i) ? 'num' : '' }, h)))),
      el('tbody', {}, list.length ? list.map(f => {
        const c = invCalc(f);
        const projs = [...new Set((f.lines || []).map(l => l.projectId))];
        return el('tr', { class: 'click', onclick: () => openInvoice(f) },
          el('td', { class: 'nowrap' }, fmtDate(f.date)),
          el('td', {}, el('div', { class: 'cell-title' }, f.supplier || '—', (D.documents || []).some(d => d.invoiceId === f.id) ? el('span', { title: 'Има прикачен файл' }, ' 📎') : null), el('div', { class: 'cell-sub' }, '№ ' + (f.number || '') + ' · ' + (f.lines || []).map(l => l.name).filter(Boolean).join(', '))),
          el('td', {}, projs.map(pid => pid === STOCK ? el('div', {}, el('a', { href: '#stock', onclick: e => e.stopPropagation() }, 'Склад')) : pid ? el('div', {}, el('a', { href: '#order/' + pid, onclick: e => e.stopPropagation() }, (byId('projects', pid) || {}).title || pid)) : el('div', { class: 'muted' }, 'Общ разход'))),
          el('td', { class: 'num' }, money(c.base)), el('td', { class: 'num muted' }, money(c.vat)), el('td', { class: 'num strong' }, money(c.total)),
          el('td', {}, f.paid ? el('span', { class: 'badge green' }, 'платена' + (f.paidDate ? ' ' + fmtDate(f.paidDate) : '')) : el('span', { class: 'badge amber' }, 'неплатена'), el('div', { class: 'cell-sub' }, f.paymentMethod || '')));
      }) : emptyRow(7, 'Още няма въведени фактури.')),
      list.length ? el('tfoot', {}, el('tr', {}, el('td', {}, 'Общо'), el('td', {}, `${list.length} фактури`), el('td', {}),
        el('td', { class: 'num' }, money(tot.base)), el('td', { class: 'num' }, money(tot.vat)), el('td', { class: 'num' }, money(tot.total)),
        el('td', { class: tot.unpaid ? 'bad' : 'muted' }, tot.unpaid ? 'неплатени ' + money(tot.unpaid) : 'всичко платено'))) : null))));
}

function openInvoice(inv, preset = {}) {
  const original = inv;
  const f = inv ? clone(inv) : { supplier: '', number: '', date: todayISO(), paymentMethod: 'Превод по сметка', paid: false, vatRate: 20, lines: [{ name: '', qty: '', price: '', projectId: preset.projectId || '', compId: 'new' }] };
  f.lines = f.lines || [];
  const dlg = el('dialog', { class: 'modal wide' });
  const close = () => { dlg.close(); dlg.remove(); };
  const linesBox = el('div'), totalsBox = el('div', { class: 'inv-totals' });
  const projOpts = () => {
    const open = D.projects.filter(P_OPEN), done = D.projects.filter(p => !P_OPEN(p));
    return [el('option', { value: '' }, 'Общ разход (не е за поръчка)'), el('option', { value: STOCK }, '→ Към склада (заприходи)'),
      el('optgroup', { label: 'Активни поръчки' }, open.map(p => el('option', { value: p.id }, p.title))),
      done.length ? el('optgroup', { label: 'Приключени' }, done.map(p => el('option', { value: p.id }, p.title))) : null];
  };
  const drawTotals = () => { const c = invCalc(f); put(totalsBox, el('span', {}, 'Без ДДС: ', el('strong', {}, money(c.base))), el('span', {}, `ДДС ${num(f.vatRate) ?? 20}%: `, el('strong', {}, money(c.vat))), el('span', {}, 'Общо: ', el('strong', {}, money(c.total)))); };
  const drawLines = () => {
    put(linesBox, el('div', { class: 'table-wrap' }, el('table', { class: 'tbl lines inv-lines' },
      el('thead', {}, el('tr', {}, ['Стока / услуга', 'Брой', 'Цена без ДДС', 'Сума', 'За поръчка', 'Към кой компонент', ''].map((h, i) => el('th', { class: [1, 2, 3].includes(i) ? 'num' : '' }, h)))),
      el('tbody', {}, f.lines.map((l, i) => {
        const p = l.projectId && l.projectId !== STOCK && byId('projects', l.projectId);
        const comps = p ? ensureCids(p).components.filter(k => !(l.createdComp && k.cid === l.compId) && (k.name || '').trim()) : [];
        const sumCell = el('td', { class: 'num total' }, money((num(l.qty) || 0) * (num(l.price) || 0)));
        const numIn = key => el('input', { inputmode: 'decimal', class: 'num', value: l[key] ?? '', oninput: e => { const n = num(e.target.value); l[key] = e.target.value.trim() === '' ? '' : (n ?? e.target.value); sumCell.textContent = money((num(l.qty) || 0) * (num(l.price) || 0)); drawTotals(); } });
        const projSel = el('select', { onchange: e => { l.projectId = e.target.value; l.compId = 'new'; l.createdComp = false; drawLines(); } }, projOpts());
        projSel.value = l.projectId || '';
        const compSel = p ? el('select', { onchange: e => { l.compId = e.target.value; l.createdComp = false; const k = comps.find(x => x.cid === l.compId); if (k && !l.name) { l.name = k.name; if (!l.qty) l.qty = k.qty; drawLines(); } } },
          el('option', { value: 'new', selected: l.createdComp || l.compId === 'new' || !l.compId }, '➕ Допълнителен разход (нов ред)'),
          comps.map(k => el('option', { value: k.cid, selected: !l.createdComp && k.cid === l.compId }, `${k.name} (${k.qty ?? '?'} бр.${num(k.unitCost) === null ? ', без цена' : ''})`)))
          : l.projectId === STOCK ? el('select', { onchange: e => { l.stockId = e.target.value; } }, el('option', { value: '' }, '➕ Нов артикул (с това име)'), stockOpts().slice(1).map(([v, t]) => el('option', { value: v, selected: v === l.stockId }, t)))
          : el('span', { class: 'muted small' }, '—');
        return el('tr', {},
          el('td', {}, el('input', { value: l.name || '', placeholder: 'напр. Ръчен палетен стреч', oninput: e => { l.name = e.target.value; } })),
          el('td', { class: 'num' }, numIn('qty')), el('td', { class: 'num' }, numIn('price')), sumCell,
          el('td', {}, projSel), el('td', {}, compSel),
          el('td', { class: 'row-x' }, el('button', { class: 'ghost sm', onclick: () => { f.lines.splice(i, 1); drawLines(); } }, '✕')));
      })),
      el('tfoot', {}, el('tr', {}, el('td', { colspan: 7 }, el('button', { class: 'ghost sm', onclick: () => { const last = f.lines[f.lines.length - 1]; f.lines.push({ name: '', qty: '', price: '', projectId: last ? last.projectId : (preset.projectId || ''), compId: 'new' }); drawLines(); } }, '+ Ред')))))));
    drawTotals();
  };
  drawLines();
  const head = grid([
    { key: 'supplier', label: 'Доставчик', list: knownSuppliers(), half: true },
    { key: 'number', label: 'Фактура №', half: true },
    { key: 'date', label: 'Дата', type: 'date', half: true },
    { key: 'paymentMethod', label: 'Начин на плащане', type: 'select', options: PAY_METHODS, half: true },
    { key: 'vatRate', label: 'ДДС %', type: 'number', half: true },
    { key: 'fileLink', label: 'Файл / снимка (линк към Drive)', type: 'link', half: true },
    { key: 'paid', label: 'Платена', type: 'bool', half: true },
    { key: 'paidDate', label: 'Дата на плащане', type: 'date', half: true },
    { key: 'notes', label: 'Бележка', type: 'textarea', rows: 2 },
  ], f, k => { if (k === 'vatRate') drawTotals(); });
  const save = async () => {
    if (!(f.supplier || '').trim() || !(f.number || '').trim()) { toast('Въведете доставчик и номер на фактурата.'); return; }
    f.lines = f.lines.filter(l => (l.name || '').trim() || num(l.price));
    if (!f.lines.length) { toast('Добавете поне един ред.'); return; }
    if (f.lines.some(l => !(l.name || '').trim())) { toast('Всеки ред трябва да има наименование.'); return; }
    try {
      await applyInvoice(f, original);
      const saved = await saveRecord('invoices', f, original);
      close();
      const pids = [...new Set(saved.lines.map(l => l.projectId).filter(x => x && x !== STOCK))];
      toast(pids.length ? 'Фактурата е въведена и разходът е добавен към поръчката.' : 'Фактурата е въведена като общ разход.', 'ok');
      render();
    } catch { /* toast shown */ }
  };
  put(dlg,
    el('div', { class: 'modal-head' }, el('h2', {}, inv ? invTitle(inv) : 'Нова фактура от доставчик'), el('button', { class: 'ghost sm', onclick: close }, '✕')),
    el('div', { class: 'modal-body' }, head,
      el('h4', {}, 'Редове от фактурата'),
      el('p', { class: 'muted small' }, 'За всеки ред изберете поръчката. „Допълнителен разход“ добавя нов ред в себестойността на поръчката (напр. стреч, транспорт, допечатка). Ако фактурата е за вече планиран компонент – изберете го и покупната му цена ще се обнови.'),
      linesBox, totalsBox, inv ? invDocsBox(inv, close) : null),
    el('div', { class: 'modal-foot' },
      inv ? el('button', { class: 'ghost danger', onclick: async () => {
        if (!confirm('Да изтрия ли фактурата? Допълнителните разходи, добавени от нея, също ще бъдат премахнати от поръчките.')) return;
        try { await applyInvoice({ lines: [] }, inv); await deleteRecord('invoices', inv.id); close(); render(); toast('Фактурата е изтрита.', 'ok'); } catch (err) { toast(err.message); }
      } }, 'Изтрий') : null,
      el('span', { class: 'spacer' }),
      el('button', { class: 'ghost', onclick: close }, 'Откажи'),
      el('button', { class: 'primary', onclick: save }, 'Запази фактурата')));
  document.body.append(dlg);
  dlg.showModal();
}

// Writes the invoice into the linked orders: updates the chosen component or adds an extra-cost line.
async function applyInvoice(f, prev) {
  const touched = new Map();
  const draftOf = pid => {
    if (!touched.has(pid)) { const o = byId('projects', pid); if (!o) return null; touched.set(pid, { orig: o, dr: ensureCids(clone(o)) }); }
    return touched.get(pid).dr;
  };
  if (prev) for (const l of prev.lines || []) if (l.projectId && l.createdComp) { const dr = draftOf(l.projectId); if (dr) dr.components = dr.components.filter(k => k.cid !== l.compId); }
  const ref = `Ф-ра ${f.number || ''} от ${fmtDate(f.date)} (${f.supplier || ''})`;
  for (const l of f.lines || []) {
    if (!l.projectId || l.projectId === STOCK) { l.compId = ''; l.createdComp = false; continue; }
    const dr = draftOf(l.projectId);
    if (!dr) continue;
    const k = l.compId && l.compId !== 'new' && !l.createdComp ? dr.components.find(x => x.cid === l.compId) : null;
    if (k) {
      if (num(l.price) !== null) k.unitCost = num(l.price);
      if (!k.supplier) k.supplier = f.supplier;
      k.status = 'Получено';
      if (!String(k.note || '').includes(String(f.number || '~'))) k.note = [k.note, ref].filter(Boolean).join('; ');
      l.createdComp = false;
    } else {
      const cid = newCid();
      dr.components.push({ cid, name: l.name, supplier: f.supplier, qty: num(l.qty) ?? '', unitCost: num(l.price) ?? '', status: 'Получено', note: ref, extra: true });
      l.compId = cid; l.createdComp = true;
    }
  }
  for (const { orig, dr } of touched.values()) await saveRecord('projects', dr, orig);
  await applyInvoiceStock(f, prev);
}


// =====================================================================
// СКЛАД – наличности, приход (от фактури / ръчно), изписване (по поръчки)
// =====================================================================
const STOCK = '@stock';
const MOVE_KINDS = [['in', 'Приход'], ['out', 'Изписване'], ['adj', 'Корекция (±)']];
const moveQty = m => { const q = num(m.qty) || 0; return m.kind === 'out' ? -Math.abs(q) : m.kind === 'in' ? Math.abs(q) : q; };
const stockQty = it => (it.moves || []).reduce((a, m) => a + moveQty(m), 0);
const newMid = () => 'm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const stockLabel = it => `${it.title || '—'} (${nf0.format(stockQty(it))} ${it.unit || 'бр.'})`;
const stockOpts = () => [['', '—'], ...(D.stock || []).slice().sort((a, b) => String(a.title || '').localeCompare(String(b.title || ''), 'bg')).map(it => [it.id, stockLabel(it)])];
const invKey = f => f && (f.supplier || f.number) ? 'inv:' + norm(f.supplier) + '|' + String(f.number || '').trim() : '';
const lastMove = it => (it.moves || []).map(m => m.date).filter(isISO).sort().pop() || '';

// Поръчка → изписване от склада за компонентите с избран складов артикул.
async function syncOrderStock(p) {
  if (!Array.isArray(D.stock) || !p || !p.id) return;
  const want = p.status === 'Отказана' ? [] : (p.components || []).filter(k => k.stockId && byId('stock', k.stockId));
  for (const it of D.stock) {
    const mine = want.filter(k => k.stockId === it.id);
    const had = (it.moves || []).filter(m => m.src === 'order' && m.projectId === p.id);
    if (!mine.length && !had.length) continue;
    const dr = clone(it);
    dr.moves = (dr.moves || []).filter(m => !(m.src === 'order' && m.projectId === p.id));
    const firstIn = (it.moves || []).filter(m => m.kind === 'in' && isISO(m.date)).map(m => m.date).sort()[0] || '';
    for (const k of mine) {
      const qty = Math.abs(num(k.qty) || 0);
      const prev = had.filter(m => m.cid === k.cid);
      // разделено по протоколи (няколко дати) и със същото общо количество – запазва се
      if (prev.length > 1 && prev.reduce((a, m) => a + Math.abs(num(m.qty) || 0), 0) === qty) { dr.moves.push(...prev); continue; }
      // доставена поръчка – датата на доставка; недоставена – още е в склада (резерв) до крайния срок
      let date = P_SHIPPED.includes(p.status) ? (p.deliveryDate || (prev[0] || {}).date || p.orderDate || todayISO()) : (p.deliveryDate || (isISO(p.deadline) && p.deadline > todayISO() ? p.deadline : todayISO()));
      if (firstIn && date < firstIn) date = firstIn;
      dr.moves.push({ mid: 'o-' + p.id + '-' + k.cid, kind: 'out', qty, date, src: 'order', projectId: p.id, cid: k.cid, ref: (p.title || '') + ' – ' + (k.name || '') });
    }
    if (JSON.stringify(dr.moves) === JSON.stringify(it.moves || [])) continue;
    try { await saveRecord('stock', dr, it); } catch { /* toast shown */ }
  }
}

// Фактура → приход в склада за редовете с „Към склада“.
async function applyInvoiceStock(f, prev) {
  if (!Array.isArray(D.stock)) D.stock = [];
  const keys = new Set([invKey(f), invKey(prev)].filter(Boolean));
  const lines = (f.lines || []).filter(l => l.projectId === STOCK);
  const touched = new Map();
  const draftOf = it => { if (!touched.has(it.id)) touched.set(it.id, { orig: it, dr: clone(it) }); return touched.get(it.id).dr; };
  for (const it of D.stock) if ((it.moves || []).some(m => m.src === 'inv' && keys.has(m.inv))) { const dr = draftOf(it); dr.moves = dr.moves.filter(m => !(m.src === 'inv' && keys.has(m.inv))); }
  const ref = `Ф-ра ${f.number || ''} от ${fmtDate(f.date)} (${f.supplier || ''})`;
  for (const l of lines) {
    let it = l.stockId && byId('stock', l.stockId);
    const move = { mid: newMid(), kind: 'in', qty: Math.abs(num(l.qty) || 0), date: f.date || todayISO(), src: 'inv', inv: invKey(f), ref, price: num(l.price) };
    if (!it) {
      const saved = await saveRecord('stock', { title: (l.name || '').trim(), unit: 'бр.', supplier: f.supplier || '', unitCost: num(l.price) ?? '', minQty: '', moves: [move] }, null);
      l.stockId = saved.id; continue;
    }
    const dr = draftOf(it);
    dr.moves = dr.moves || [];
    dr.moves.push(move);
    if (num(l.price) !== null) dr.unitCost = num(l.price);
    if (!dr.supplier) dr.supplier = f.supplier || '';
  }
  for (const { orig, dr } of touched.values()) await saveRecord('stock', dr, orig);
}

// Компоненти от доставени/приключени поръчки без фактура или без „Получено“.
function stockAudit() {
  const invLinked = new Set((D.invoices || []).flatMap(f => (f.lines || []).filter(l => l.projectId && l.compId).map(l => l.projectId + '|' + l.compId)));
  const rows = [];
  for (const p of D.projects.filter(x => P_SHIPPED.includes(x.status))) (p.components || []).forEach((k, i) => {
    if (!(k.name || '').trim() || k.noInv) return;
    const qty = num(k.qty) || 0, cost = num(k.unitCost);
    if (!qty || cost === 0) return;
    const reasons = [];
    const hasInv = invLinked.has(p.id + '|' + k.cid) || /ф-ра|фактура|№\s*\d|\d{4,}/i.test(String(k.note || '')) || !!k.stockId;
    if (!hasInv) reasons.push('няма фактура');
    if (!['Получено', 'На склад'].includes(k.status || '')) reasons.push(k.status ? 'статус „' + k.status + '“' : 'без статус');
    if (reasons.length) rows.push({ p, k, i, reasons });
  });
  return rows;
}
async function patchComp(p, i, patch, after) {
  const draft = ensureCids(clone(p));
  Object.assign(draft.components[i], patch);
  try { await saveRecord('projects', draft, p); toast(`„${draft.components[i].name}“ е обновен.`, 'ok'); } catch { /* toast shown */ }
  after();
}

function renderStock() {
  if (!Array.isArray(D.stock)) D.stock = [];
  const q = norm(ui.q);
  const all = D.stock.map(it => ({ it, qty: stockQty(it) }));
  const list = all.filter(({ it, qty }) => (ui.stockZero || Math.abs(qty) > 0.0001 || !(it.moves || []).length) && (!q || norm([it.title, it.supplier, it.location, it.notes].join(' ')).includes(q)))
    .sort((a, b) => String(a.it.title || '').localeCompare(String(b.it.title || ''), 'bg'));
  const value = all.reduce((a, { it, qty }) => a + (qty > 0 ? qty * (num(it.unitCost) || 0) : 0), 0);
  const low = all.filter(({ it, qty }) => num(it.minQty) !== null && qty < num(it.minQty));
  const neg = all.filter(({ qty }) => qty < -0.0001);
  const audit = stockAudit();
  const k = (label, v, sub, cls = '') => el('div', { class: 'kpi ' + cls }, el('div', { class: 'kpi-label' }, label), el('div', { class: 'kpi-value' }, v), sub ? el('div', { class: 'kpi-sub' }, sub) : null);
  const moves = D.stock.flatMap(it => (it.moves || []).map(m => ({ it, m }))).sort((a, b) => String(b.m.date || '').localeCompare(String(a.m.date || ''))).slice(0, 40);
  const ed = canEdit('stock');
  put(app,
    el('div', { class: 'page-head' }, el('h1', {}, 'Склад'),
      el('div', { class: 'tools' },
        el('input', { type: 'search', class: 'search', placeholder: 'Артикул, доставчик, място…', value: ui.q, oninput: e => { ui.q = e.target.value; clearTimeout(renderStock.t); renderStock.t = setTimeout(() => { renderStock(); const s = $('.search'); s.focus(); s.setSelectionRange(s.value.length, s.value.length); }, 250); } }),
        el('label', { class: 'inline-check' }, el('input', { type: 'checkbox', checked: !!ui.stockZero, onchange: e => { ui.stockZero = e.target.checked; renderStock(); } }), ' и изчерпаните'),
        ed ? el('button', { class: 'secondary', onclick: () => openStockMove(null) }, '+ Движение') : null,
        ed ? el('button', { class: 'primary', onclick: () => openStockItem(null) }, '+ Нов артикул') : null)),
    el('div', { class: 'kpis' },
      k('Артикули в наличност', String(all.filter(x => x.qty > 0.0001).length), all.length + ' артикула общо', 'accent'),
      FIN ? k('Стойност на склада', money0(value), 'по последна покупна цена') : null,
      k('Под минимума', String(low.length), low.length ? low.map(x => x.it.title).slice(0, 3).join(', ') : 'няма', low.length ? '' : ''),
      k('За проверка', String(audit.length + neg.length), `${audit.length} компонента от приключени поръчки` + (neg.length ? ` · ${neg.length} с отрицателна наличност` : ''))),
    el('p', { class: 'muted small' }, 'Приход: въведете фактура от доставчик и за реда изберете „→ Към склада“, или добавете движение ръчно (напр. остатък от поръчка). Изписване: в поръчката, на реда на компонента изберете артикула в колона „От склад“ – при запис количеството се изписва автоматично.'),
    el('section', { class: 'card' }, el('h3', {}, 'Наличности'), el('div', { class: 'table-wrap' }, el('table', { class: 'tbl' },
      el('thead', {}, el('tr', {}, ['Артикул', 'Наличност', 'Мин.', 'Цена / бр.', 'Стойност', 'Последно движение'].map((h, i) => FIN || ![3, 4].includes(i) ? el('th', { class: [1, 2, 3, 4].includes(i) ? 'num' : '' }, h) : null))),
      el('tbody', {}, list.length ? list.map(({ it, qty }) => el('tr', { class: 'click', onclick: () => openStockItem(it) },
        el('td', {}, el('div', { class: 'cell-title' }, it.title || '—'), el('div', { class: 'cell-sub' }, [it.supplier, it.location].filter(Boolean).join(' · '))),
        el('td', { class: 'num strong ' + (qty < 0 || (num(it.minQty) !== null && qty < num(it.minQty)) ? 'bad' : '') }, nf0.format(qty) + ' ' + (it.unit || 'бр.')),
        el('td', { class: 'num muted' }, num(it.minQty) === null ? '' : nf0.format(num(it.minQty))),
        FIN ? el('td', { class: 'num' }, num(it.unitCost) === null ? el('span', { class: 'muted' }, '—') : money(num(it.unitCost))) : null,
        FIN ? el('td', { class: 'num' }, num(it.unitCost) === null || qty <= 0 ? '' : money(qty * num(it.unitCost))) : null,
        el('td', { class: 'nowrap muted' }, fmtDate(lastMove(it)))))
        : emptyRow(FIN ? 6 : 4, D.stock.length ? 'Няма артикули по този филтър.' : 'Складът е празен. Добавете артикул или въведете фактура с ред „→ Към склада“.'))))),
    stockReportCard(),
    audit.length ? el('section', { class: 'card' }, el('h3', {}, 'Доставени поръчки – компоненти без фактура / без „Получено“'),
      el('p', { class: 'muted small' }, 'Всеки компонент на доставена поръчка трябва да е заприходен по фактура. „Получено“ сменя статуса; „Без фактура – ОК“ маркира покупки в брой или собствен труд, за да не излизат повече тук.'),
      el('div', { class: 'table-wrap' }, el('table', { class: 'tbl' },
        el('thead', {}, el('tr', {}, ['Поръчка', 'Компонент', 'Брой', 'Бележка', 'Липсва', ''].map((h, i) => el('th', { class: i === 2 ? 'num' : '' }, h)))),
        el('tbody', {}, audit.map(({ p, k, i, reasons }) => el('tr', {},
          el('td', {}, el('a', { href: '#order/' + p.id }, p.title)),
          el('td', {}, el('div', { class: 'cell-title' }, k.name), el('div', { class: 'cell-sub' }, k.supplier || '')),
          el('td', { class: 'num' }, k.qty ?? ''),
          el('td', { class: 'small muted' }, k.note || ''),
          el('td', {}, reasons.map(r => el('span', { class: 'badge amber', style: 'margin-right:4px' }, r))),
          el('td', { class: 'num nowrap' },
            canEdit('orders') && !['Получено', 'На склад'].includes(k.status || '') ? el('button', { class: 'ghost sm', onclick: () => patchComp(p, i, { status: 'Получено' }, renderStock) }, 'Получено') : null, ' ',
            canEdit('orders') && reasons.includes('няма фактура') ? el('button', { class: 'ghost sm', onclick: () => patchComp(p, i, { noInv: true, status: k.status || 'Получено' }, renderStock) }, 'Без фактура – ОК') : null))))))) : null,
    el('section', { class: 'card' }, el('h3', {}, 'Последни движения'), el('div', { class: 'table-wrap' }, el('table', { class: 'tbl' },
      el('thead', {}, el('tr', {}, ['Дата', 'Артикул', 'Движение', 'Количество', 'Основание'].map((h, i) => el('th', { class: i === 3 ? 'num' : '' }, h)))),
      el('tbody', {}, moves.length ? moves.map(({ it, m }) => el('tr', { class: 'click', onclick: () => openStockItem(it) },
        el('td', { class: 'nowrap' }, fmtDate(m.date)), el('td', {}, it.title),
        el('td', {}, (MOVE_KINDS.find(x => x[0] === m.kind) || [, '—'])[1]),
        el('td', { class: 'num strong ' + (moveQty(m) < 0 ? 'bad' : 'good') }, (moveQty(m) > 0 ? '+' : '') + nf0.format(moveQty(m))),
        el('td', {}, m.projectId && byId('projects', m.projectId) ? el('a', { href: '#order/' + m.projectId, onclick: e => e.stopPropagation() }, m.ref || byId('projects', m.projectId).title) : (m.ref || '')))) : emptyRow(5, 'Още няма движения.'))))));
}

// Справка за период: начална наличност, приход, разход, крайна наличност и стойност.
function stockReport(from, to) {
  return (D.stock || []).map(it => {
    let open = 0, inn = 0, out = 0;
    for (const m of it.moves || []) {
      const d = isISO(m.date) ? m.date : '';
      const q = moveQty(m);
      if (!d || d < from) { open += q; continue; }
      if (d > to) continue;
      if (q >= 0) inn += q; else out += -q;
    }
    const close = open + inn - out;
    const price = num(it.unitCost);
    return { it, open, inn, out, close, price, value: price === null ? null : close * price };
  }).filter(r => r.open || r.inn || r.out || r.close)
    .sort((a, b) => String(a.it.title || '').localeCompare(String(b.it.title || ''), 'bg'));
}
function stockReportCard() {
  const now = new Date(), pm = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  if (!ui.repFrom) { ui.repFrom = `${pm.getFullYear()}-${pad(pm.getMonth() + 1)}-01`; const last = new Date(pm.getFullYear(), pm.getMonth() + 1, 0); ui.repTo = `${last.getFullYear()}-${pad(last.getMonth() + 1)}-${pad(last.getDate())}`; }
  const box = el('div');
  const setMonth = (y, m) => { ui.repFrom = `${y}-${pad(m)}-01`; const l = new Date(y, m, 0); ui.repTo = `${y}-${pad(m)}-${pad(l.getDate())}`; draw(); };
  const draw = () => {
    const rows = stockReport(ui.repFrom, ui.repTo);
    const tot = rows.reduce((a, r) => { a.value += r.value || 0; return a; }, { value: 0 });
    const ym = ui.repFrom.slice(0, 7);
    put(box,
      el('div', { class: 'tools', style: 'display:flex;flex-wrap:wrap;gap:8px;align-items:flex-end;margin-bottom:10px' },
        el('label', { class: 'field', style: 'margin:0' }, el('span', { class: 'muted small', style: 'display:block' }, 'Месец'),
          el('input', { type: 'month', value: ym, onchange: e => { const [y, m] = e.target.value.split('-').map(Number); if (y && m) setMonth(y, m); } })),
        el('label', { class: 'field', style: 'margin:0' }, el('span', { class: 'muted small', style: 'display:block' }, 'или от'), el('input', { type: 'date', value: ui.repFrom, onchange: e => { ui.repFrom = e.target.value; draw(); } })),
        el('label', { class: 'field', style: 'margin:0' }, el('span', { class: 'muted small', style: 'display:block' }, 'до'), el('input', { type: 'date', value: ui.repTo, onchange: e => { ui.repTo = e.target.value; draw(); } })),
        el('button', { class: 'primary', type: 'button', onclick: () => stockReportXLSX(ui.repFrom, ui.repTo) }, 'Изтегли Excel (.xlsx)'),
        el('button', { class: 'ghost', type: 'button', onclick: () => stockReportPrint(ui.repFrom, ui.repTo) }, 'Печат / PDF')),
      el('div', { class: 'table-wrap' }, el('table', { class: 'tbl' },
        el('thead', {}, el('tr', {}, ['Артикул', 'Мярка', 'Начална наличност', 'Приход', 'Разход', 'Крайна наличност', 'Цена / бр.', 'Стойност'].map((h, i) => FIN || i < 6 ? el('th', { class: i >= 2 ? 'num' : '' }, h) : null))),
        el('tbody', {}, rows.length ? rows.map(r => el('tr', { class: 'click', onclick: () => openStockItem(r.it) },
          el('td', {}, r.it.title), el('td', {}, r.it.unit || 'бр.'),
          el('td', { class: 'num' }, nf0.format(r.open)), el('td', { class: 'num' }, r.inn ? '+' + nf0.format(r.inn) : '—'), el('td', { class: 'num' }, r.out ? '−' + nf0.format(r.out) : '—'),
          el('td', { class: 'num strong' }, nf0.format(r.close)),
          FIN ? el('td', { class: 'num' }, r.price === null ? '—' : money(r.price)) : null,
          FIN ? el('td', { class: 'num' }, r.value === null ? '—' : money(r.value)) : null)) : emptyRow(FIN ? 8 : 6, 'Няма движения и наличности за периода.')),
        rows.length && FIN ? el('tfoot', {}, el('tr', {}, el('td', { colspan: 7 }, el('b', {}, `Стойност на склада към ${fmtDate(ui.repTo)}`)), el('td', { class: 'num' }, el('b', {}, money(tot.value))))) : null)));
  };
  draw();
  return el('section', { class: 'card' }, el('h3', {}, 'Справка за счетоводството'),
    el('p', { class: 'muted small' }, 'Изберете месец (или период). Начална наличност = всичко преди периода; приход и разход = движенията в периода; крайна наличност = към последния ден. „Изтегли Excel“ дава оформен файл за счетоводството (лист „Наличности“ и лист „Движения“); „Печат / PDF“ – за печат.'), box);
}
function stockReportMoves(from, to) {
  return (D.stock || []).flatMap(it => (it.moves || []).filter(m => isISO(m.date) && m.date >= from && m.date <= to).map(m => ({ it, m })))
    .sort((a, b) => a.m.date.localeCompare(b.m.date) || String(a.it.title).localeCompare(String(b.it.title), 'bg'));
}
// ---------- малък генератор на .xlsx (без външни библиотеки) ----------
const XL_CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function xlZip(files) {
  const enc = new TextEncoder(), parts = [], central = []; let off = 0;
  const u16 = v => [v & 255, (v >>> 8) & 255], u32 = v => [v & 255, (v >>> 8) & 255, (v >>> 16) & 255, (v >>> 24) & 255];
  for (const [name, text] of files) {
    const nb = enc.encode(name), data = enc.encode(text);
    let crc = 0xFFFFFFFF; for (const b of data) crc = XL_CRC[(crc ^ b) & 255] ^ (crc >>> 8); crc = (crc ^ 0xFFFFFFFF) >>> 0;
    const head = [...u16(20), ...u16(0x0800), ...u16(0), ...u16(0), ...u16(0x21), ...u32(crc), ...u32(data.length), ...u32(data.length), ...u16(nb.length), ...u16(0)];
    parts.push(new Uint8Array([0x50, 0x4b, 3, 4, ...head]), nb, data);
    central.push(new Uint8Array([0x50, 0x4b, 1, 2, ...u16(20), ...head, ...u16(0), ...u16(0), ...u16(0), ...u32(0), ...u32(off)]), nb);
    off += 30 + nb.length + data.length;
  }
  const csize = central.reduce((a, p) => a + p.length, 0);
  return new Blob([...parts, ...central, new Uint8Array([0x50, 0x4b, 5, 6, 0, 0, 0, 0, ...u16(files.length), ...u16(files.length), ...u32(csize), ...u32(off), 0, 0])],
    { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}
// sheets: [{ name, widths: [..], rows: [[cell|value]], merge: ['A1:I1'], freeze: 'A5', landscape }]
// cell: { v, s (стил), f (формула) }; стилове: 0 обикн., 1 заглавие, 2 сив курсив, 3 горен ред, 4 текст, 5 цяло, 6 €, 7 удебелен, 8 удебелен €, 9 ±цяло, 10 синьо цяло, 11 синьо €
function xlBuild(sheets) {
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '');
  const col = i => { let s = ''; i++; while (i) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; };
  const sheetXml = sh => {
    const rows = sh.rows.map((r, ri) => `<row r="${ri + 1}">` + r.map((c, ci) => {
      if (c === null || c === undefined || c === '') return '';
      const o = typeof c === 'object' ? c : { v: c }; const ref = col(ci) + (ri + 1); const s = o.s ? ` s="${o.s}"` : '';
      if (o.f) return `<c r="${ref}"${s}><f>${esc(o.f)}</f>${typeof o.v === 'number' ? `<v>${o.v}</v>` : ''}</c>`;
      if (typeof o.v === 'number') return `<c r="${ref}"${s}><v>${o.v}</v></c>`;
      return `<c r="${ref}"${s} t="inlineStr"><is><t xml:space="preserve">${esc(o.v ?? '')}</t></is></c>`;
    }).join('') + '</row>').join('');
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">`
      + (sh.landscape ? '<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>' : '')
      + `<sheetViews><sheetView workbookViewId="0">${sh.freeze ? `<pane ySplit="${+sh.freeze.replace(/\D/g, '') - 1}" topLeftCell="${sh.freeze}" activePane="bottomLeft" state="frozen"/>` : ''}</sheetView></sheetViews>`
      + `<cols>${(sh.widths || []).map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols>`
      + `<sheetData>${rows}</sheetData>` + (sh.merge && sh.merge.length ? `<mergeCells count="${sh.merge.length}">${sh.merge.map(m => `<mergeCell ref="${m}"/>`).join('')}</mergeCells>` : '')
      + (sh.landscape ? '<pageSetup orientation="landscape" paperSize="9" fitToWidth="1" fitToHeight="0"/>' : '') + '</worksheet>';
  };
  const styles = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<numFmts count="3"><numFmt numFmtId="164" formatCode="#,##0;\\-#,##0;&quot;–&quot;"/><numFmt numFmtId="165" formatCode="#,##0.00\\ &quot;€&quot;;\\-#,##0.00\\ &quot;€&quot;;&quot;–&quot;"/><numFmt numFmtId="166" formatCode="\\+#,##0;\\-#,##0;0"/></numFmts>
<fonts count="7"><font><sz val="10"/><name val="Arial"/></font><font><b/><sz val="14"/><name val="Arial"/></font><font><i/><sz val="10"/><color rgb="FF555555"/><name val="Arial"/></font><font><b/><sz val="10"/><color rgb="FFFFFFFF"/><name val="Arial"/></font><font><b/><sz val="10"/><name val="Arial"/></font><font><sz val="10"/><color rgb="FF0000FF"/><name val="Arial"/></font><font><sz val="10"/><color rgb="FF333333"/><name val="Arial"/></font></fonts>
<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF1F2A44"/></patternFill></fill></fills>
<borders count="2"><border/><border><left style="thin"><color rgb="FFBBBBBB"/></left><right style="thin"><color rgb="FFBBBBBB"/></right><top style="thin"><color rgb="FFBBBBBB"/></top><bottom style="thin"><color rgb="FFBBBBBB"/></bottom></border></borders>
<cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="12">
<xf fontId="0"/><xf fontId="1" applyFont="1"/><xf fontId="2" applyFont="1"/>
<xf fontId="3" fillId="2" borderId="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>
<xf fontId="0" borderId="1" applyBorder="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf>
<xf fontId="0" borderId="1" numFmtId="164" applyBorder="1" applyNumberFormat="1"/><xf fontId="0" borderId="1" numFmtId="165" applyBorder="1" applyNumberFormat="1"/>
<xf fontId="4" applyFont="1"/><xf fontId="4" borderId="1" numFmtId="165" applyFont="1" applyBorder="1" applyNumberFormat="1"/>
<xf fontId="0" borderId="1" numFmtId="166" applyBorder="1" applyNumberFormat="1"/>
<xf fontId="5" borderId="1" numFmtId="164" applyFont="1" applyBorder="1" applyNumberFormat="1"/><xf fontId="5" borderId="1" numFmtId="165" applyFont="1" applyBorder="1" applyNumberFormat="1"/>
</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
  const files = [
    ['[Content_Types].xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`],
    ['_rels/.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ['xl/workbook.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${sheets.map((s, i) => `<sheet name="${esc(s.name.slice(0, 31))}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets><calcPr fullCalcOnLoad="1"/></workbook>`],
    ['xl/_rels/workbook.xml.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`],
    ['xl/styles.xml', styles],
    ...sheets.map((s, i) => [`xl/worksheets/sheet${i + 1}.xml`, sheetXml(s)]),
  ];
  return xlZip(files);
}
function xlDownload(blob, name) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
  document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
}
function stockReportXLSX(from, to) {
  const rows = stockReport(from, to), moves = stockReportMoves(from, to);
  const H = ['Артикул', 'Мярка', 'Доставчик', `Начална наличност ${fmtDate(from)}`, 'Приход', 'Разход', `Крайна наличност ${fmtDate(to)}`, ...(FIN ? ['Цена / бр. (€, без ДДС)', 'Стойност (€, без ДДС)'] : [])];
  const r0 = 5, body = rows.map((r, i) => { const n = r0 + i; return [{ v: r.it.title, s: 4 }, { v: r.it.unit || 'бр.', s: 4 }, { v: r.it.supplier || '', s: 4 },
    { v: r.open, s: 10 }, { v: r.inn, s: 10 }, { v: r.out, s: 10 }, { f: `D${n}+E${n}-F${n}`, v: r.close, s: 5 },
    ...(FIN ? [{ v: r.price ?? 0, s: 11 }, { f: `G${n}*H${n}`, v: Math.round(r.close * (r.price || 0) * 100) / 100, s: 6 }] : [])]; });
  const last = r0 + rows.length - 1, total = rows.reduce((a, r) => a + (r.value || 0), 0);
  const shipped = D.projects.filter(p => P_SHIPPED.includes(p.status) && isISO(p.deliveryDate) && p.deliveryDate > to).map(p => `${p.title} (${fmtDate(p.deliveryDate)})`);
  const open = D.projects.filter(p => !P_SHIPPED.includes(p.status) && p.status !== 'Отказана' && (p.components || []).some(k => k.stockId)).map(p => p.title);
  const notes = ['Бележки:', '• Сините числа са от склада в darinero.com/admin (фактури, протоколи и поръчки); черните са формули.',
    '• Изписването е по дата на доставка на поръчката (при частични доставки – по дата на протокола).',
    shipped.length ? '• Доставени след периода (изписват се в следващ месец): ' + shipped.join('; ') + '.' : null,
    open.length ? `• Стоката за недоставените поръчки е в склада към ${fmtDate(to)} като резерв: ` + open.join('; ') + '.' : null].filter(Boolean);
  const sheet1 = { name: 'Наличности', widths: [52, 8, 32, 14, 10, 10, 14, 14, 16], freeze: 'A5', landscape: true, merge: ['A1:I1', 'A2:I2'],
    rows: [[{ v: 'ДАРИНЕРО ООД – складова справка', s: 1 }], [{ v: `Период: ${fmtDate(from)} – ${fmtDate(to)} · Склад: Котовск 12, Русе · Всички цени и стойности са без ДДС`, s: 2 }], [],
      H.map(h => ({ v: h, s: 3 })), ...body,
      FIN ? [{ v: `Общо стойност на склада към ${fmtDate(to)}`, s: 7 }, '', '', '', '', '', '', '', { f: rows.length ? `SUM(I${r0}:I${last})` : '0', v: Math.round(total * 100) / 100, s: 8 }] : [],
      [], ...notes.map((t, i) => [{ v: t, s: i ? 0 : 7 }])] };
  const sheet2 = { name: 'Движения', widths: [12, 44, 12, 12, 56, 40], freeze: 'A2',
    rows: [['Дата', 'Артикул', 'Движение', 'Количество', 'Основание', 'Поръчка'].map(h => ({ v: h, s: 3 })),
      ...moves.map(({ it, m }) => [{ v: fmtDate(m.date), s: 4 }, { v: it.title, s: 4 }, { v: (MOVE_KINDS.find(x => x[0] === m.kind) || [, ''])[1], s: 4 }, { v: moveQty(m), s: 9 }, { v: m.ref || '', s: 4 }, { v: m.projectId ? ((byId('projects', m.projectId) || {}).title || m.projectId) : '', s: 4 }])] };
  const mon = from.slice(0, 7) === to.slice(0, 7) && from.endsWith('-01') ? MONTHS[+from.slice(5, 7) - 1].toLowerCase() + ' ' + from.slice(0, 4) : `${from} – ${to}`;
  xlDownload(xlBuild([sheet1, sheet2]), `Склад Даринеро ${mon}.xlsx`);
}

function stockReportCSV(from, to) {
  const q = v => '"' + String(v ?? '').replace(/"/g, '""') + '"';
  const n = v => v === null || v === undefined ? '' : String(Math.round(v * 100) / 100).replace('.', ',');
  const rows = stockReport(from, to);
  const L = [[`Даринеро ООД – складова справка ${fmtDate(from)} – ${fmtDate(to)}`], [],
    ['Артикул', 'Мярка', 'Доставчик', 'Начална наличност', 'Приход', 'Разход', 'Крайна наличност', ...(FIN ? ['Цена / бр. без ДДС', 'Стойност без ДДС'] : [])],
    ...rows.map(r => [r.it.title, r.it.unit || 'бр.', r.it.supplier || '', n(r.open), n(r.inn), n(r.out), n(r.close), ...(FIN ? [n(r.price), n(r.value)] : [])]),
    ...(FIN ? [['', '', '', '', '', '', '', 'Общо', n(rows.reduce((a, r) => a + (r.value || 0), 0))]] : []),
    [], ['Детайли – движения за периода'], ['Дата', 'Артикул', 'Движение', 'Количество', 'Основание', 'Поръчка'],
    ...stockReportMoves(from, to).map(({ it, m }) => [fmtDate(m.date), it.title, (MOVE_KINDS.find(x => x[0] === m.kind) || [, ''])[1], n(moveQty(m)), m.ref || '', m.projectId ? ((byId('projects', m.projectId) || {}).title || m.projectId) : ''])];
  const csv = '﻿' + L.map(r => r.map(q).join(';')).join('\r\n');
  const a = el('a', { href: URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })), download: `Склад Даринеро ${from} – ${to}.csv` });
  document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}
function stockReportPrint(from, to) {
  const rows = stockReport(from, to);
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const tr = c => '<tr>' + c.map((x, i) => `<td${i >= 2 ? ' class="n"' : ''}>${esc(x)}</td>`).join('') + '</tr>';
  const tot = rows.reduce((a, r) => a + (r.value || 0), 0);
  const html = `<!doctype html><html><head><meta charset="utf-8"><title>Складова справка ${fmtDate(from)} – ${fmtDate(to)}</title><style>body{font:12px Arial,sans-serif;margin:24px}h1{font-size:16px;margin:0 0 4px}h2{font-size:13px;margin:22px 0 6px}table{border-collapse:collapse;width:100%}td,th{border:1px solid #bbb;padding:4px 6px;text-align:left}th{background:#eee}.n{text-align:right}p{margin:0 0 12px;color:#555}</style></head><body>
<h1>Даринеро ООД – складова справка</h1><p>Период: ${fmtDate(from)} – ${fmtDate(to)} · Склад: Котовск 12, Русе · Изготвена: ${fmtDate(todayISO())}</p>
<table><tr><th>Артикул</th><th>Мярка</th><th class="n">Начална</th><th class="n">Приход</th><th class="n">Разход</th><th class="n">Крайна</th>${FIN ? '<th class="n">Цена</th><th class="n">Стойност</th>' : ''}</tr>
${rows.map(r => tr([r.it.title, r.it.unit || 'бр.', nf0.format(r.open), nf0.format(r.inn), nf0.format(r.out), nf0.format(r.close), ...(FIN ? [r.price === null ? '' : money(r.price), r.value === null ? '' : money(r.value)] : [])])).join('')}
${FIN ? `<tr><td colspan="7"><b>Общо стойност към ${fmtDate(to)}</b></td><td class="n"><b>${money(tot)}</b></td></tr>` : ''}</table>
<h2>Движения за периода</h2><table><tr><th>Дата</th><th>Артикул</th><th>Движение</th><th class="n">Количество</th><th>Основание</th></tr>
${stockReportMoves(from, to).map(({ it, m }) => tr([fmtDate(m.date), it.title, (MOVE_KINDS.find(x => x[0] === m.kind) || [, ''])[1], nf0.format(moveQty(m)), m.ref || ''])).join('')}</table>
<script>window.onload=()=>window.print()<\/script></body></html>`;
  const w = window.open('', '_blank'); if (!w) { toast('Разрешете изскачащите прозорци, за да отпечатате.'); return; }
  w.document.write(html); w.document.close();
}

function moveRows(it, redraw) {
  const projSel = m => { const s = el('select', { onchange: e => { m.projectId = e.target.value; } }, el('option', { value: '' }, '—'), D.projects.slice().sort((a, b) => String(pDate(b)).localeCompare(String(pDate(a)))).map(p => el('option', { value: p.id }, p.title))); s.value = m.projectId || ''; return s; };
  return el('div', { class: 'table-wrap' }, el('table', { class: 'tbl lines' },
    el('thead', {}, el('tr', {}, ['Дата', 'Движение', 'Количество', 'Основание (фактура, протокол…)', 'Поръчка', ''].map((h, i) => el('th', { class: i === 2 ? 'num' : '' }, h)))),
    el('tbody', {}, (it.moves || []).map((m, i) => {
      const auto = m.src === 'order' || m.src === 'inv';
      return el('tr', { title: auto ? (m.src === 'order' ? 'Изписано автоматично от поръчката – променя се от самата поръчка' : 'Заприходено от фактура – променя се от фактурата') : '' },
        el('td', {}, el('input', { type: 'date', value: isISO(m.date) ? m.date : '', disabled: auto, oninput: e => { m.date = e.target.value; } })),
        el('td', {}, el('select', { disabled: auto, onchange: e => { m.kind = e.target.value; redraw(); } }, MOVE_KINDS.map(([v, l]) => el('option', { value: v, selected: m.kind === v }, l)))),
        el('td', { class: 'num' }, el('input', { class: 'num', inputmode: 'decimal', value: m.qty ?? '', disabled: auto, oninput: e => { m.qty = num(e.target.value) ?? e.target.value; } })),
        el('td', {}, el('input', { value: m.ref || '', disabled: auto, oninput: e => { m.ref = e.target.value; } })),
        el('td', {}, auto ? (m.projectId ? el('a', { href: '#order/' + m.projectId }, (byId('projects', m.projectId) || {}).title || m.projectId) : el('span', { class: 'muted small' }, 'фактура')) : projSel(m)),
        el('td', { class: 'row-x' }, auto ? null : el('button', { class: 'ghost sm', onclick: () => { it.moves.splice(i, 1); redraw(); } }, '✕')));
    })),
    el('tfoot', {}, el('tr', {}, el('td', { colspan: 6 }, el('button', { class: 'ghost sm', onclick: () => { it.moves.push({ mid: newMid(), kind: 'in', qty: '', date: todayISO(), ref: '', projectId: '' }); redraw(); } }, '+ Движение'))))));
}

function openStockItem(item) {
  const it = item ? clone(item) : { title: '', unit: 'бр.', supplier: '', unitCost: '', minQty: '', location: 'Котовск 12, Русе', notes: '', moves: [] };
  it.moves = it.moves || [];
  const dlg = el('dialog', { class: 'modal wide' });
  const close = () => { dlg.close(); dlg.remove(); };
  const movesBox = el('div'), qtyBox = el('div', { class: 'inv-totals' });
  const draw = () => { put(movesBox, moveRows(it, draw)); put(qtyBox, el('span', {}, 'Наличност: ', el('strong', {}, nf0.format(stockQty(it)) + ' ' + (it.unit || 'бр.')))); };
  draw();
  const head = grid([
    { key: 'title', label: 'Артикул', half: true },
    { key: 'unit', label: 'Мярка', half: true },
    { key: 'supplier', label: 'Доставчик', list: knownSuppliers(), half: true },
    FIN ? { key: 'unitCost', label: 'Покупна цена / бр. (без ДДС)', type: 'money', half: true } : null,
    { key: 'minQty', label: 'Минимална наличност', type: 'number', half: true },
    { key: 'location', label: 'Място', half: true },
    { key: 'notes', label: 'Бележка', type: 'textarea', rows: 2 },
  ].filter(Boolean), it, () => {});
  const save = async () => {
    if (!(it.title || '').trim()) { toast('Въведете име на артикула.'); return; }
    it.moves = it.moves.filter(m => m.src || num(m.qty));
    try { await saveRecord('stock', it, item); close(); toast('Артикулът е запазен.', 'ok'); render(); } catch { /* toast shown */ }
  };
  const used = item && D.projects.some(p => (p.components || []).some(k => k.stockId === item.id));
  put(dlg,
    el('div', { class: 'modal-head' }, el('h2', {}, item ? item.title : 'Нов складов артикул'), el('button', { class: 'ghost sm', onclick: close }, '✕')),
    el('div', { class: 'modal-body' }, head, el('h4', {}, 'Движения'),
      el('p', { class: 'muted small' }, 'Приход – влиза в склада; Изписване – излиза (за поръчка, мостра, брак); Корекция – след преброяване, с + или −. Движенията от фактури и поръчки се управляват оттам.'),
      movesBox, qtyBox),
    el('div', { class: 'modal-foot' },
      item && !used && !(item.moves || []).some(m => m.src) ? el('button', { class: 'ghost danger', onclick: async () => { if (!confirm('Да изтрия ли артикула?')) return; try { await deleteRecord('stock', item.id); close(); render(); } catch (err) { toast(err.message); } } }, 'Изтрий') : null,
      el('span', { class: 'spacer' }),
      el('button', { class: 'ghost', onclick: close }, 'Откажи'),
      el('button', { class: 'primary', onclick: save }, 'Запази')));
  document.body.append(dlg);
  dlg.showModal();
}

function openStockMove() {
  if (!D.stock.length) { openStockItem(null); return; }
  const m = { mid: newMid(), kind: 'in', qty: '', date: todayISO(), ref: '', projectId: '' };
  let itemId = '';
  const dlg = el('dialog', { class: 'modal' });
  const close = () => { dlg.close(); dlg.remove(); };
  const sel = el('select', { onchange: e => { itemId = e.target.value; } }, stockOpts().map(([v, l]) => el('option', { value: v }, l)));
  const tmp = { moves: [m] };
  const box = el('div');
  const draw = () => put(box, moveRows(tmp, draw));
  draw();
  put(dlg,
    el('div', { class: 'modal-head' }, el('h2', {}, 'Складово движение'), el('button', { class: 'ghost sm', onclick: close }, '✕')),
    el('div', { class: 'modal-body' }, el('label', { class: 'field' }, el('span', {}, 'Артикул'), sel), box),
    el('div', { class: 'modal-foot' }, el('span', { class: 'spacer' }), el('button', { class: 'ghost', onclick: close }, 'Откажи'),
      el('button', { class: 'primary', onclick: async () => {
        const it = byId('stock', itemId);
        if (!it) { toast('Изберете артикул.'); return; }
        const ms = tmp.moves.filter(x => num(x.qty));
        if (!ms.length) { toast('Въведете количество.'); return; }
        const dr = clone(it); dr.moves = [...(dr.moves || []), ...ms];
        try { await saveRecord('stock', dr, it); close(); toast('Движението е записано.', 'ok'); render(); } catch { /* toast shown */ }
      } }, 'Запиши')));
  document.body.append(dlg);
  dlg.showModal();
}


// dialogs follow the rights of their own section
{ const f = openDeal; openDeal = (...a) => { DLG_SEC = 'deals'; return f(...a); }; }
{ const f = openDocUpload; openDocUpload = (...a) => { DLG_SEC = 'documents'; return f(...a); }; }
{ const f = openDocEdit; openDocEdit = (...a) => { DLG_SEC = 'documents'; return f(...a); }; }
{ const f = openInvoice; openInvoice = (...a) => { DLG_SEC = 'invoices'; return f(...a); }; }

// ---------- boot ----------
async function boot() {
  try {
    const r = await api('load');
    D = r.data; ME = r.me; USERS = r.users; INQ = Array.isArray(r.inquiries) ? r.inquiries : [];
    document.body.classList.toggle('nodelete', !PERM().delete);
    if (!Array.isArray(D.invoices)) D.invoices = [];
    if (!Array.isArray(D.documents)) D.documents = [];
    if (!Array.isArray(D.expenses)) D.expenses = [];
    if (!Array.isArray(D.stock)) D.stock = [];
    parseHash(); render();
  } catch (err) { put(app, el('p', { class: 'error' }, 'Неуспешно зареждане: ' + err.message)); }
}

// ---------- общи разходи на фирмата (наем, счетоводство, реклама, такси) ----------
const EXP_CATS = ['Наем склад', 'Счетоводство', 'Реклама Meta (Facebook / Instagram)', 'Реклама Google', 'Банкови такси', 'Софтуер и абонаменти', 'Куриер / доставка', 'Хонорари / заплати', 'Консумативи и опаковки (общи)', 'Други'];
const expShare = e => { const s = num(e.share); return s === null ? 100 : s; };
const expEff = e => (num(e.amount) || 0) * expShare(e) / 100;
const expDate = d => /^\d{4}-\d{2}-\d{2}$/.test(String(d || '')) ? String(d).split('-').reverse().join('.') : String(d || '');
function expList(year, month) {
  return (D.expenses || []).filter(e => {
    const d = String(e.date || '');
    if (!d) return false;
    if (year && +d.slice(0, 4) !== +year) return false;
    if (month && +d.slice(5, 7) !== +month) return false;
    return true;
  });
}
function expTotal(year, month) { return expList(year, month).reduce((a, e) => a + expEff(e), 0); }
function netAfterExp(margin, exp) {
  const s = D.settings || {};
  const cr = num(s.corpTax), dr = num(s.divTax);
  const corpRate = (cr === null ? 10 : cr) / 100, divRate = (dr === null ? 5 : dr) / 100;
  const pre = margin - exp;
  const corp = pre > 0 ? pre * corpRate : 0;
  const div = pre - corp > 0 ? (pre - corp) * divRate : 0;
  return pre - corp - div;
}
function renderExpenses() {
  if (!Array.isArray(D.expenses)) D.expenses = [];
  const years = [...new Set([new Date().getFullYear(), ...D.expenses.map(e => +String(e.date || '').slice(0, 4)).filter(Boolean)])].sort((a, b) => b - a);
  const list = expList(ui.year, ui.month).sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
  const total = list.reduce((a, e) => a + expEff(e), 0);
  const periodLabel = (ui.month ? MONTHS[ui.month - 1] + ' ' : '') + (ui.year || 'Всички години');
  const margin = D.projects.filter(p => p.status !== 'Отказана' && inPeriod(p)).reduce((a, p) => a + calc(p).margin, 0);
  const net = netAfterExp(margin, total);
  const controls = el('div', { class: 'period' },
    el('select', { onchange: e => { ui.year = +e.target.value; renderExpenses(); } },
      el('option', { value: 0, selected: !ui.year }, 'Всички години'),
      years.map(y => el('option', { value: y, selected: ui.year === y }, String(y)))),
    el('select', { onchange: e => { ui.month = +e.target.value; renderExpenses(); } },
      el('option', { value: 0, selected: !ui.month }, 'Цялата година'),
      MONTHS.map((m, i) => el('option', { value: i + 1, selected: ui.month === i + 1 }, m))));
  const k = (label, value, sub, cls = '') => el('div', { class: 'kpi ' + cls }, el('div', { class: 'kpi-label' }, label), el('div', { class: 'kpi-value' }, value), sub ? el('div', { class: 'kpi-sub' }, sub) : null);
  const kpis = el('div', { class: 'kpis' },
    k('Брутен марж от поръчките', money0(margin), periodLabel, 'accent'),
    k('Общи разходи', total ? '− ' + money0(total) : money0(0), list.length + ' разхода за периода'),
    k('Печалба преди данъци', money0(margin - total), 'марж − общи разходи'),
    k('Чиста печалба', money0(net), 'след корп. и дивидентен данък', 'strong'));
  const today = new Date().toISOString().slice(0, 10);
  const f = {
    date: el('input', { type: 'date', value: today }),
    cat: el('select', {}, EXP_CATS.map(c => el('option', { value: c }, c))),
    amount: el('input', { type: 'text', inputmode: 'decimal', placeholder: 'напр. 160,00', style: 'width:110px' }),
    share: el('input', { type: 'number', value: 100, min: 0, max: 100, step: 1, style: 'width:70px' }),
    note: el('input', { type: 'text', placeholder: 'Фактура № … / доставчик', style: 'min-width:260px' }),
  };
  const lbl = (t, n) => el('label', { class: 'field', style: 'margin:0' }, el('span', { class: 'muted', style: 'display:block;font-size:12px' }, t), n);
  const addBtn = el('button', { class: 'primary', type: 'button', onclick: async () => {
    const amount = num(f.amount.value);
    if (!f.date.value || amount === null) { toast('Попълнете дата и сума.'); return; }
    addBtn.disabled = true;
    try {
      const sh = num(f.share.value);
      await saveRecord('expenses', { date: f.date.value, cat: f.cat.value, amount, share: sh === null ? 100 : sh, note: f.note.value.trim() }, null);
      toast('Разходът е записан.');
      renderExpenses();
    } catch (err) { addBtn.disabled = false; }
  } }, '+ Добави разход');
  const form = el('section', { class: 'card' },
    el('div', { class: 'card-head' }, el('h3', {}, 'Добави разход')),
    el('div', { style: 'display:flex;flex-wrap:wrap;gap:10px;align-items:flex-end;padding:4px 0 8px' },
      lbl('Дата (на фактурата)', f.date), lbl('Вид', f.cat), lbl('Сума без ДДС, €', f.amount), lbl('Дял за Даринеро, %', f.share), lbl('Бележка', f.note), addBtn),
    el('p', { class: 'muted', style: 'font-size:13px;margin:4px 0 0' }, 'Всички суми са без ДДС. „Дял“ е частта от разхода, която е за корпоративната дейност на Даринеро – напр. наемът и счетоводството са 50% (другата половина е в Gifts Kitty). Разходите се вадят от брутния марж в „Табло“.'));
  const byCat = {};
  list.forEach(e => { const c = e.cat || 'Други'; byCat[c] = (byCat[c] || 0) + expEff(e); });
  const table = el('section', { class: 'card' },
    el('div', { class: 'card-head' }, el('h3', {}, 'Разходи – ' + periodLabel)),
    el('table', { class: 'tbl' },
      el('thead', {}, el('tr', {}, ['Дата', 'Вид', 'Бележка', 'Сума без ДДС', 'Дял', 'За Даринеро', ''].map((h, i) => el('th', { class: [3, 4, 5].includes(i) ? 'num' : '' }, h)))),
      el('tbody', {}, list.length ? list.map(e => el('tr', {},
        el('td', {}, expDate(e.date)),
        el('td', {}, e.cat || '—'),
        el('td', {}, e.note || ''),
        el('td', { class: 'num' }, money(num(e.amount) || 0)),
        el('td', { class: 'num' }, expShare(e) + '%'),
        el('td', { class: 'num' }, money(expEff(e))),
        el('td', {}, el('button', { type: 'button', class: 'ghost', title: 'Изтрий', onclick: async () => {
          if (!confirm('Да изтрия ли този разход?')) return;
          try { await deleteRecord('expenses', e.id); renderExpenses(); } catch (err) { toast(err.message); }
        } }, '✕')))) : el('tr', {}, el('td', { colspan: 7, class: 'muted' }, 'Няма въведени разходи за периода.'))),
      list.length ? el('tfoot', {}, el('tr', {}, el('td', { colspan: 5 }, el('b', {}, 'Общо')), el('td', { class: 'num' }, el('b', {}, money(total))), el('td', {}))) : null),
    Object.keys(byCat).length ? el('p', { class: 'muted', style: 'font-size:13px' }, Object.entries(byCat).sort((a, b) => b[1] - a[1]).map(([c, v]) => c + ': ' + money(v)).join(' · ')) : null);
  put(app, el('div', { class: 'page-head' }, el('h1', {}, 'Общи разходи'), controls), kpis, form, table);
}

boot();
})();