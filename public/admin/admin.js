/* DARINERO admin panel – edits /api/content.php data through /admin/api.php */
(() => {
  'use strict';

  // ---------- helpers ----------
  const $ = (sel, root = document) => root.querySelector(sel);
  const el = (tag, attrs = {}, ...children) => {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (v === undefined || v === null || v === false) continue;
      if (k === 'class') node.className = v;
      else if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
      else if (k === 'html') node.innerHTML = v;
      else node.setAttribute(k, v === true ? '' : v);
    }
    for (const c of children.flat(Infinity)) if (c !== null && c !== undefined && c !== false) node.append(c.nodeType ? c : document.createTextNode(String(c)));
    return node;
  };
  const clone = o => JSON.parse(JSON.stringify(o));

  async function api(action, body, isForm) {
    const opts = { method: 'POST', headers: { 'X-CSRF': window.CSRF }, credentials: 'same-origin' };
    if (isForm) opts.body = body;
    else { opts.headers['Content-Type'] = 'application/json'; opts.body = JSON.stringify(body || {}); }
    const res = await fetch('/admin/api.php?action=' + encodeURIComponent(action), opts);
    const json = await res.json().catch(() => ({ ok: false, error: 'Неочакван отговор от сървъра.' }));
    if (json.relogin) { alertBox('Сесията е изтекла. Презаредете страницата и влезте отново.'); }
    if (!json.ok) throw Object.assign(new Error(json.error || 'Грешка'), { data: json });
    return json;
  }

  const TRANSLIT = { а:'a',б:'b',в:'v',г:'g',д:'d',е:'e',ж:'zh',з:'z',и:'i',й:'y',к:'k',л:'l',м:'m',н:'n',о:'o',п:'p',р:'r',с:'s',т:'t',у:'u',ф:'f',х:'h',ц:'ts',ч:'ch',ш:'sh',щ:'sht',ъ:'a',ь:'y',ю:'yu',я:'ya' };
  const slugify = s => String(s || '').toLowerCase().split('').map(c => TRANSLIT[c] ?? c).join('')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'item-' + Date.now().toString(36);

  // ---------- schema ----------
  const ITEM = [
    { key: 'id', label: 'ID', type: 'id', from: 'name' },
    { key: 'name', label: 'Име', type: 'text' },
    { key: 'description', label: 'Описание', type: 'text' },
    { key: 'image', label: 'Снимка (по желание)', type: 'image' },
  ];
  const SCHEMA = {
    categories: { label: 'Категории', titleKey: 'title', fields: [
      { key: 'id', label: 'ID (част от адреса /category/…)', type: 'id', from: 'title' },
      { key: 'title', label: 'Заглавие', type: 'text' },
      { key: 'seoTitle', label: 'Заглавие за Google (ако е празно – заглавието)', type: 'text' },
      { key: 'metaDescription', label: 'Описание за Google (до ~160 символа)', type: 'textarea', rows: 2 },
      { key: 'description', label: 'Описание', type: 'textarea' },
      { key: 'longDescription', label: 'Подробен текст за страницата (празен ред = нов абзац)', type: 'textarea' },
      { key: 'image', label: 'Снимка', type: 'image' },
      { key: 'relatedCaseStudies', label: 'Реализирани проекти (ID на case study, по едно на ред)', type: 'list' },
    ]},
    products: { label: 'Продукти', titleKey: 'title', groupBy: 'categoryId', fields: [
      { key: 'id', label: 'ID (част от адреса /product/…)', type: 'id', from: 'title' },
      { key: 'categoryId', label: 'Категория', type: 'category' },
      { key: 'title', label: 'Заглавие', type: 'text' },
      { key: 'seoTitle', label: 'Заглавие за Google (ако е празно – заглавието)', type: 'text' },
      { key: 'metaDescription', label: 'Описание за Google (до ~160 символа)', type: 'textarea', rows: 2 },
      { key: 'positioning', label: 'Кратко позициониране (под заглавието)', type: 'text' },
      { key: 'description', label: 'Описание', type: 'textarea' },
      { key: 'images', label: 'Снимки', type: 'images' },
      { key: 'isReadyProposal', label: 'Готово предложение (без конфигуратор)', type: 'bool' },
      { key: 'budget', label: 'Бюджет', type: 'text', half: true },
      { key: 'minQuantity', label: 'Минимално количество', type: 'text', half: true },
      { key: 'leadTime', label: 'Срок за изработка', type: 'text', half: true },
      { key: 'occasionType', label: 'Повод', type: 'text', half: true },
      { key: 'suitableFor', label: 'Подходящо за', type: 'text', half: true },
      { key: 'boxStyle', label: 'Стил на кутията', type: 'text', half: true },
      { key: 'personalizationType', label: 'Тип персонализация', type: 'text', half: true },
      { key: 'individualDelivery', label: 'Индивидуална доставка', type: 'bool', half: true },
      { key: 'defaultItems', label: 'Включени продукти в кутията', type: 'array', titleKey: 'name', fields: ITEM },
      { key: 'optionalItems', label: 'Допълнителни (по избор) продукти', type: 'array', titleKey: 'name', fields: ITEM },
      { key: 'personalizationOptions', label: 'Опции за персонализация', type: 'list' },
      { key: 'suitableForList', label: 'Подходящо за (списък)', type: 'list' },
      { key: 'whyChooseList', label: 'Защо да изберете (списък)', type: 'list' },
      { key: 'brandingDescription', label: 'Текст за брандиране', type: 'textarea' },
      { key: 'technicalSpecs', label: 'Технически характеристики', type: 'array', titleKey: 'label', fields: [
        { key: 'label', label: 'Характеристика', type: 'text', half: true }, { key: 'value', label: 'Стойност', type: 'text', half: true } ] },
      { key: 'personalizationMinQuantity', label: 'Минимум за персонализация (ако е различен от минималното количество; само число)', type: 'text', half: true },
      { key: 'relatedCaseStudies', label: 'Свързани case studies (ID, по едно на ред; празно = последните 2)', type: 'list' },
      { key: 'faqs', label: 'Въпроси за този продукт', type: 'array', titleKey: 'question', fields: [
        { key: 'question', label: 'Въпрос', type: 'text' }, { key: 'answer', label: 'Отговор', type: 'textarea' } ] },
    ]},
    concepts: { label: 'Концепции', titleKey: 'title', fields: [
      { key: 'id', label: 'ID', type: 'id', from: 'title' },
      { key: 'title', label: 'Заглавие', type: 'text' },
      { key: 'category', label: 'Етикет (напр. Onboarding)', type: 'text' },
      { key: 'description', label: 'Описание', type: 'textarea' },
      { key: 'image', label: 'Снимка', type: 'image' },
      { key: 'link', label: 'Линк при клик (напр. /contact или /case-study/econt-logistics)', type: 'text' },
    ]},
    caseStudies: { label: 'Case Studies', titleKey: 'title', fields: [
      { key: 'id', label: 'ID (част от адреса /case-study/…)', type: 'id', from: 'title' },
      { key: 'title', label: 'Заглавие', type: 'text' },
      { key: 'seoTitle', label: 'Заглавие за Google (ако е празно – заглавието)', type: 'text' },
      { key: 'metaDescription', label: 'Описание за Google (до ~160 символа; ако е празно – краткото описание)', type: 'textarea', rows: 2 },
      { key: 'subtitle', label: 'Подзаглавие', type: 'text' },
      { key: 'client', label: 'Клиент', type: 'text', half: true },
      { key: 'industry', label: 'Индустрия', type: 'text', half: true },
      { key: 'occasion', label: 'Повод', type: 'text', half: true },
      { key: 'quantity', label: 'Обем (напр. 75 комплекта)', type: 'text', half: true },
      { key: 'services', label: 'Какво направихме (списък)', type: 'list' },
      { key: 'shortSummary', label: 'Кратко описание (за картата в списъка)', type: 'textarea' },
      { key: 'cardImage', label: 'Снимка за картата в списъка', type: 'image' },
      { key: 'image', label: 'Голяма снимка на страницата', type: 'image' },
      { key: 'imageAlt', label: 'Описание на голямата снимка (ALT – за Google и незрящи)', type: 'text' },
      { key: 'ctaTop', label: 'Бутон в началото (празно = няма бутон)', type: 'text' },
      { key: 'summaryTitle', label: 'Заглавие на секция 1 (празно = „1. Резюме“)', type: 'text' },
      { key: 'summary', label: '1. Резюме (всеки ред с • става точка; „## “ в началото = подзаглавие; [текст](/страница) = линк)', type: 'textarea', rows: 8 },
      { key: 'challengeTitle', label: 'Заглавие на секция 2 (празно = „2. Предизвикателството“)', type: 'text' },
      { key: 'challenge', label: '2. Предизвикателството', type: 'textarea', rows: 8 },
      { key: 'solutionTitle', label: 'Заглавие на секция 3 (празно = „3. Нашето решение“)', type: 'text' },
      { key: 'solution', label: '3. Нашето решение', type: 'textarea', rows: 14 },
      { key: 'ctaMiddle', label: 'Бутон след решението (празно = няма бутон)', type: 'text' },
      { key: 'resultsTitle', label: 'Заглавие на секция 4 (празно = „4. Резултати и въздействие“)', type: 'text' },
      { key: 'results', label: '4. Резултати', type: 'list', multiline: true },
      { key: 'eventsTitle', label: 'За какви поводи е подходящо – заглавие', type: 'text' },
      { key: 'events', label: 'За какви поводи е подходящо – списък', type: 'list' },
      { key: 'eventsNote', label: 'За какви поводи – текст под списъка', type: 'textarea', rows: 2 },
      { key: 'faqs', label: 'Често задавани въпроси', type: 'array', titleKey: 'question', fields: [
        { key: 'question', label: 'Въпрос', type: 'text' }, { key: 'answer', label: 'Отговор', type: 'textarea' } ] },
      { key: 'ctaBottomTitle', label: 'Покана в края – заглавие (празно = няма покана)', type: 'text' },
      { key: 'ctaBottomText', label: 'Покана в края – текст', type: 'textarea', rows: 3 },
      { key: 'ctaBottom', label: 'Покана в края – текст на бутона', type: 'text' },
      { key: 'testimonial', label: 'Отзив от клиента', type: 'object', fields: [
        { key: 'text', label: 'Текст', type: 'textarea' },
        { key: 'author', label: 'Автор', type: 'text', half: true },
        { key: 'company', label: 'Компания / длъжност', type: 'text', half: true } ] },
      { key: 'feedbackImages', label: 'Обратна връзка от клиента – скрийншоти на писма/съобщения (БЕЗ имена и фирми)', type: 'images' },
      { key: 'feedbackText', label: 'Текстът от скрийншотите (за Google и незрящи посетители; без имена)', type: 'textarea', rows: 5 },
      { key: 'gallery', label: 'Галерия', type: 'images' },
      { key: 'galleryAlts', label: 'Описания на снимките в галерията (ALT, по едно на ред, в същия ред)', type: 'list' },
    ]},
    services: { label: 'Услуги', titleKey: 'title', fields: [
      { key: 'id', label: 'ID', type: 'id', from: 'title' },
      { key: 'title', label: 'Заглавие', type: 'text' },
      { key: 'description', label: 'Описание', type: 'textarea' },
      { key: 'useCase', label: 'Кога се използва', type: 'text' },
      { key: 'value', label: 'Стойност за клиента', type: 'text' },
      { key: 'budget', label: 'Бюджет', type: 'text' },
    ]},
    catalogs: { label: 'Каталози (PDF)', titleKey: 'title', fields: [
      { key: 'id', label: 'ID', type: 'id', from: 'title' },
      { key: 'title', label: 'Заглавие', type: 'text' },
      { key: 'status', label: 'Статус', type: 'select', half: true, options: [['active', 'Активен – вижда се на сайта'], ['upcoming', 'Предстоящ – подготвен, още не се вижда'], ['archived', 'Архивиран – скрит']] },
      { key: 'occasion', label: 'Повод (тематична страница)', type: 'themePage', half: true },
      { key: 'link', label: 'Бутонът „Вижте комплектите“ води към (ако е празно – към повода)', type: 'themePage', half: true },
      { key: 'description', label: 'Кратко описание (1–2 изречения)', type: 'textarea', rows: 2 },
      { key: 'priceRange', label: 'Ценови диапазон (напр. 3–39 € без ДДС)', type: 'text', half: true },
      { key: 'pages', label: 'Брой страници', type: 'text', half: true },
      { key: 'cover', label: 'Корица', type: 'image' },
      { key: 'pdf', label: 'PDF файл', type: 'pdf' },
      { key: 'mailchimpTag', label: 'Етикет в Mailchimp (напр. katalog-koleda)', type: 'text' },
    ]},
    themePages: { label: 'Тематични страници (поводи)', titleKey: 'name', fields: [
      { key: 'id', label: 'Адрес на страницата (напр. koledni-podaraci → darinero.com/koledni-podaraci)', type: 'id', from: 'name' },
      { key: 'name', label: 'Повод (кратко име, напр. Коледа)', type: 'text', half: true },
      { key: 'hidden', label: 'Скрита страница', type: 'bool', half: true },
      { key: 'seoTitle', label: 'Заглавие за Google', type: 'text' },
      { key: 'metaDescription', label: 'Описание за Google (до ~160 символа)', type: 'textarea', rows: 2 },
      { key: 'h1', label: 'Главно заглавие на страницата', type: 'text' },
      { key: 'intro', label: 'Уводен текст', type: 'textarea', rows: 4 },
      { key: 'deadlineEnabled', label: 'Показвай лентата „Краен срок“', type: 'bool' },
      { key: 'deadline', label: 'Текст на лентата „Краен срок“', type: 'textarea', rows: 2 },
      { key: 'giftSets', label: 'Акцентни комплекти', type: 'array', titleKey: 'name', fields: [
        { key: 'name', label: 'Име', type: 'text' },
        { key: 'description', label: 'Съдържание / описание', type: 'textarea', rows: 2 },
        { key: 'price', label: 'Цена без ДДС (напр. 15 € или от 10 €)', type: 'text', half: true },
        { key: 'type', label: 'Тип', type: 'select', half: true, options: [['Готов комплект', 'Готов комплект'], ['Артикул за ваш комплект', 'Артикул за ваш комплект']] },
        { key: 'withLogo', label: 'С вашето лого', type: 'bool', half: true },
        { key: 'hidden', label: 'Изчерпан / скрит', type: 'bool', half: true },
        { key: 'image', label: 'Снимка', type: 'image' } ] },
      { key: 'sections', label: 'Текстови секции (заглавие + текст, празен ред = нов абзац)', type: 'array', titleKey: 'heading', fields: [
        { key: 'heading', label: 'Заглавие на секцията', type: 'text' }, { key: 'text', label: 'Текст', type: 'textarea', rows: 6 } ] },
      { key: 'relatedProducts', label: 'Свързани продукти (ID на продукт, по един на ред)', type: 'list' },
      { key: 'relatedCategories', label: 'Свързани категории (ID на категория, по една на ред)', type: 'list' },
      { key: 'relatedCaseStudies', label: 'Реализирани проекти (ID на case study, по едно на ред)', type: 'list' },
      { key: 'faqs', label: 'Често задавани въпроси', type: 'array', titleKey: 'question', fields: [
        { key: 'question', label: 'Въпрос', type: 'text' }, { key: 'answer', label: 'Отговор', type: 'textarea' } ] },
    ]},
    resources: { label: 'Ресурси (статии с отговори)', titleKey: 'title', fields: [
      { key: 'id', label: 'Адрес (darinero.com/resursi/…)', type: 'id', from: 'title' },
      { key: 'title', label: 'Заглавие (въпросът, на който отговаря)', type: 'text' },
      { key: 'hidden', label: 'Скрита', type: 'bool', half: true },
      { key: 'updated', label: 'Дата на обновяване (ГГГГ-ММ-ДД)', type: 'text', half: true },
      { key: 'author', label: 'Автор (празно = Екипът на DARINERO)', type: 'text', half: true },
      { key: 'image', label: 'Снимка', type: 'image' },
      { key: 'seoTitle', label: 'Заглавие за Google (ако е празно – заглавието)', type: 'text' },
      { key: 'metaDescription', label: 'Описание за Google (до ~160 символа)', type: 'textarea', rows: 2 },
      { key: 'answer', label: 'Кратък отговор (2–3 изречения, най-отгоре)', type: 'textarea', rows: 3 },
      { key: 'showCalculator', label: 'Покажи калкулатора за бюджет', type: 'bool', half: true },
      { key: 'sections', label: 'Секции (празен ред = нов абзац, ред с „- “ = точка от списък)', type: 'array', titleKey: 'heading', fields: [
        { key: 'heading', label: 'Заглавие на секцията', type: 'text' },
        { key: 'text', label: 'Текст', type: 'textarea', rows: 8 },
        { key: 'table', label: 'Таблица (ред = „Колона 1 | Колона 2“, първият ред е заглавен)', type: 'list' } ] },
      { key: 'relatedThemes', label: 'Свързани тематични страници (адрес, по един на ред)', type: 'list' },
      { key: 'relatedProducts', label: 'Свързани продукти (ID, по един на ред)', type: 'list' },
      { key: 'relatedCaseStudies', label: 'Свързани case studies (ID, по един на ред)', type: 'list' },
      { key: 'faqs', label: 'Често задавани въпроси', type: 'array', titleKey: 'question', fields: [
        { key: 'question', label: 'Въпрос', type: 'text' }, { key: 'answer', label: 'Отговор', type: 'textarea' } ] },
    ]},
    processSteps: { label: 'Стъпки на процеса (начална страница)', titleKey: 'title', fields: [
      { key: 'number', label: 'Номер', type: 'text', half: true },
      { key: 'title', label: 'Заглавие', type: 'text', half: true },
      { key: 'description', label: 'Описание', type: 'textarea' },
    ]},
  };
  const SETTINGS = [
    { key: 'email', label: 'Имейл за контакт (показва се на сайта)', type: 'text', half: true },
    { key: 'phone', label: 'Телефон', type: 'text', half: true },
    { key: 'address', label: 'Адрес (страница Контакт)', type: 'text', half: true },
    { key: 'footerLocation', label: 'Град във футъра', type: 'text', half: true },
    { key: 'inquiryEmail', label: 'Имейл, на който пристигат запитванията', type: 'text' },
    { key: 'siteTitle', label: 'Заглавие на сайта (Google и браузър)', type: 'text' },
    { key: 'siteDescription', label: 'Описание за Google (до ~160 символа)', type: 'textarea', rows: 3 },
    { key: 'ga4Id', label: 'Google Analytics 4 – Measurement ID (G-…); празно = без статистика и без банер за бисквитки', type: 'text', half: true },
    { key: 'metaPixelId', label: 'Meta Pixel ID (по избор)', type: 'text', half: true },
    { key: 'companyId', label: 'ЕИК на Даринеро ООД (показва се в политиките за поверителност и бисквитки)', type: 'text', half: true },
    { key: 'privacyUpdated', label: 'Дата на последна промяна на политиките (напр. 04.12.2026)', type: 'text', half: true },
    { key: 'priceVatNote', label: 'Надпис след цените на продуктите (напр. „без ДДС“; празно = без надпис)', type: 'text' },
    { key: 'instagram', label: 'Instagram линк (празно = скрит)', type: 'text' },
    { key: 'facebook', label: 'Facebook линк (празно = скрит)', type: 'text' },
    { key: 'linkedin', label: 'LinkedIn линк (празно = скрит)', type: 'text' },
    { key: 'bannerEnabled', label: 'Показвай сезонния банер на началната страница', type: 'bool' },
    { key: 'bannerText', label: 'Текст на банера', type: 'text' },
    { key: 'bannerButton', label: 'Текст на бутона в банера', type: 'text', half: true },
    { key: 'bannerLink', label: 'Линк на бутона (напр. /koledni-podaraci)', type: 'text', half: true },
    { key: 'generalFaqs', label: 'Общи въпроси (показват се на всяка продуктова страница)', type: 'array', titleKey: 'question', fields: [
      { key: 'question', label: 'Въпрос', type: 'text' }, { key: 'answer', label: 'Отговор', type: 'textarea' } ] },
  ];

  const TABS = [
    ['inquiries', 'Запитвания'], ['downloads', 'Изтеглени каталози'], ['catalogs', 'Каталози'], ['themePages', 'Тематични страници'],
    ['products', 'Продукти'], ['categories', 'Категории'],
    ['caseStudies', 'Case Studies'], ['resources', 'Ресурси'], ['concepts', 'Концепции'], ['services', 'Услуги'],
    ['processSteps', 'Процес'], ['settings', 'Настройки'], ['tools', 'Mailchimp, версии и парола'],
  ];

  // ---------- state ----------
  let content = null;
  let base = null; // content as it was last loaded/saved, with its server fingerprint
  let rev = '';
  let dirty = false;
  let current = location.hash.slice(1) || 'inquiries';
  const ui = { filter: '', open: new Set() };

  const status = $('#status');
  const saveBtn = $('#saveBtn');
  const app = $('#app');

  function setDirty(v = true) {
    dirty = v;
    saveBtn.disabled = !v;
    status.textContent = v ? 'Има незапазени промени' : status.textContent;
    status.className = v ? 'warn' : 'muted';
  }
  window.addEventListener('beforeunload', e => { if (dirty) { e.preventDefault(); e.returnValue = ''; } });

  function alertBox(msg, kind = 'error') {
    const box = el('div', { class: 'toast ' + kind }, msg);
    document.body.append(box);
    setTimeout(() => box.remove(), kind === 'error' ? 7000 : 3000);
  }

  saveBtn.addEventListener('click', save);
  document.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.key === 's') { e.preventDefault(); if (dirty) save(); }
  });

  // ---------- somebody else saved in the meantime ----------
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

  /** Three-way merge: their changes + my changes. Returns the result and what both sides changed. */
  function mergeContent(b, mine, theirs) {
    const clashes = [];
    const pick = (bv, mv, tv, name) => {
      if (same(mv, tv) || same(tv, bv)) return mv;
      if (same(mv, bv)) return tv;
      clashes.push(name);
      return mv;
    };
    const out = {};
    for (const key of new Set([...Object.keys(theirs), ...Object.keys(mine)])) {
      const B = b[key], M = mine[key], T = theirs[key];
      const def = SCHEMA[key] || (key === 'settings' ? { label: 'Настройки' } : { label: key });
      const byId = [B, M, T].every(a => Array.isArray(a) && a.every(x => x && x.id) && new Set(a.map(x => x.id)).size === a.length);
      if (byId && !same(M, B) && !same(T, B) && !same(M, T)) {
        const get = (a, id) => a.find(x => x.id === id);
        const order = a => a.map(x => x.id);
        // Keep my order if I moved things, otherwise theirs; new items of the other side go after their neighbour.
        const mineMoved = !same(order(M).filter(i => get(B, i)), order(B).filter(i => get(M, i)));
        const [first, second] = mineMoved ? [order(M), order(T)] : [order(T), order(M)];
        const ids = [...first];
        second.forEach((id, i) => { if (!ids.includes(id)) ids.splice(i === 0 ? 0 : ids.indexOf(second[i - 1]) + 1, 0, id); });
        out[key] = ids.map(id => {
          const item = get(M, id) || get(T, id) || get(B, id);
          return pick(get(B, id), get(M, id), get(T, id), def.label + ' → ' + (item[def.titleKey] || id));
        }).filter(x => x !== undefined);
      } else if (key === 'settings') {
        out[key] = {};
        for (const k of new Set([...Object.keys(T || {}), ...Object.keys(M || {})])) {
          const s = SETTINGS.find(x => x.key === k);
          const v = pick((B || {})[k], (M || {})[k], (T || {})[k], 'Настройки → ' + (s ? s.label : k));
          if (v !== undefined) out[key][k] = v;
        }
      } else {
        const v = pick(B, M, T, def.label);
        if (v !== undefined) out[key] = v;
      }
    }
    return { out, clashes };
  }

  function resolveConflict(theirs, theirRev) {
    const { out, clashes } = mergeContent(base, content, theirs);
    const apply = c => { content = c; base = theirs; rev = theirRev; setDirty(!same(content, theirs)); render(); };
    if (!clashes.length) { apply(out); return save(true); }
    status.textContent = 'Не е запазено – изберете коя версия да остане';
    status.className = 'warn';
    const dlg = el('dialog', { class: 'conflict' },
      el('h2', {}, 'Някой друг е променил същото'),
      el('p', {}, 'Докато работехте, друг потребител е записал промени в същите записи. Нищо не е презаписано. Коя версия да остане за тях?'),
      el('ul', {}, clashes.map(c => el('li', {}, c))),
      el('p', { class: 'muted' }, 'Всички останали промени – вашите и чуждите – се запазват и в двата случая.'),
      el('div', { class: 'actions' },
        el('button', { type: 'button', class: 'primary', onclick: () => { dlg.remove(); apply(out); save(true); } }, 'Моята версия'),
        el('button', { type: 'button', class: 'secondary', onclick: () => { dlg.remove(); apply(mergeContent(base, theirs, content).out); if (dirty) save(true); else { status.textContent = 'Остана другата версия'; status.className = 'ok'; } } }, 'Другата версия'),
        el('button', { type: 'button', class: 'ghost', onclick: () => { dlg.remove(); setDirty(); } }, 'Още не записвай')));
    dlg.addEventListener('cancel', () => { dlg.remove(); setDirty(); });
    document.body.append(dlg);
    dlg.showModal();
  }

  async function save(merged) {
    merged = merged === true;
    const problem = validate();
    if (problem) { alertBox(problem); return; }
    saveBtn.disabled = true;
    status.textContent = 'Записване…';
    try {
      const sent = clone(content);
      const r = await api('save', { content: sent, rev });
      rev = r.rev; base = sent;
      status.textContent = 'Запазено в ' + r.savedAt + ' – промените вече са на сайта';
      status.className = 'ok';
      setDirty(!same(content, sent));
      alertBox(merged ? 'Запазено. Запазени са и промените, които друг е направил междувременно.' : 'Запазено. Промените са видими на сайта.', 'ok');
    } catch (err) {
      if (err.data && err.data.conflict) return resolveConflict(normalize(err.data.content), err.data.rev);
      saveBtn.disabled = false;
      status.textContent = 'Грешка при записа';
      alertBox(err.message);
    }
  }

  function validate() {
    for (const [section, def] of Object.entries(SCHEMA)) {
      const ids = new Set();
      for (const item of content[section] || []) {
        if (!def.fields.some(f => f.key === 'id')) break;
        if (!item.id) return `${def.label}: „${item[def.titleKey] || 'нов запис'}“ няма ID.`;
        if (ids.has(item.id)) return `${def.label}: ID „${item.id}“ се повтаря.`;
        ids.add(item.id);
      }
    }
    for (const p of content.products) {
      if (!content.categories.some(c => c.id === p.categoryId)) return `Продукт „${p.title}“ няма валидна категория.`;
    }
    return '';
  }

  // ---------- field renderers ----------
  function field(def, obj, onChange) {
    const val = obj[def.key];
    const set = v => { obj[def.key] = v; setDirty(); onChange && onChange(); };
    const wrap = el('div', { class: 'field' + (def.half ? ' half' : '') });
    const label = el('label', {}, def.label);
    wrap.append(label);

    switch (def.type) {
      case 'text':
      case 'id': {
        const input = el('input', { value: val ?? '', oninput: e => set(e.target.value) });
        if (def.type === 'id') {
          input.addEventListener('input', () => { input.value = slugify(input.value).replace(/-$/, ''); });
          input.addEventListener('blur', () => { input.value = slugify(input.value); set(input.value); });
          wrap.append(input, el('small', { class: 'muted' }, 'Само латински букви, цифри и тирета. Промяната сменя адреса на страницата.'));
        } else wrap.append(input);
        break;
      }
      case 'textarea':
        wrap.append(el('textarea', { rows: def.rows || 4, oninput: e => set(e.target.value) }, val ?? ''));
        break;
      case 'bool':
        wrap.className += ' checkbox';
        label.prepend(el('input', { type: 'checkbox', checked: !!val, onchange: e => set(e.target.checked) }));
        break;
      case 'category': {
        const sel = el('select', { onchange: e => set(e.target.value) },
          content.categories.map(c => el('option', { value: c.id, selected: c.id === val }, c.title)));
        if (!content.categories.some(c => c.id === val)) sel.prepend(el('option', { value: '', selected: true }, '— изберете —'));
        wrap.append(sel);
        break;
      }
      case 'image':
        wrap.append(imageInput(val, v => { set(v); }));
        break;
      case 'select': {
        const sel = el('select', { onchange: e => set(e.target.value) },
          def.options.map(([v, l]) => el('option', { value: v, selected: v === val }, l)));
        if (!def.options.some(([v]) => v === val)) { sel.prepend(el('option', { value: '', selected: true }, '— изберете —')); }
        wrap.append(sel);
        break;
      }
      case 'themePage': {
        const pages = content.themePages || [];
        const sel = el('select', { onchange: e => set(e.target.value) },
          pages.map(p => el('option', { value: p.id, selected: p.id === val }, p.name || p.id)));
        if (!pages.some(p => p.id === val)) sel.prepend(el('option', { value: '', selected: true }, '— изберете —'));
        wrap.append(sel);
        break;
      }
      case 'pdf': {
        const input = el('input', { value: val || '', placeholder: 'Адрес на PDF или качете файл', onchange: e => set(e.target.value.trim()) });
        const link = el('a', { href: val || '#', target: '_blank', rel: 'noopener', class: 'muted' }, val ? 'Отвори текущия PDF' : '');
        const file = el('input', { type: 'file', accept: 'application/pdf', hidden: true });
        const btn = el('button', { type: 'button', class: 'ghost sm', onclick: () => file.click() }, 'Качи PDF');
        file.addEventListener('change', async () => {
          if (!file.files[0]) return;
          const fd = new FormData(); fd.append('file', file.files[0]);
          btn.textContent = 'Качване…'; btn.disabled = true;
          try { const r = await api('upload-pdf', fd, true); input.value = r.url; set(r.url); link.href = r.url; link.textContent = 'Отвори текущия PDF'; alertBox('PDF файлът е качен. Натиснете „Запази промените“.', 'ok'); }
          catch (err) { alertBox(err.message); }
          finally { btn.textContent = 'Качи PDF'; btn.disabled = false; file.value = ''; }
        });
        wrap.append(el('div', { class: 'image-controls' }, input, el('span', {}, btn, file), link),
          el('small', { class: 'muted' }, 'При смяна на файла адресът на страницата с каталога остава същият.'));
        break;
      }
      case 'images': {
        const list = Array.isArray(val) ? val : (obj[def.key] = []);
        const box = el('div', { class: 'images' });
        const draw = () => {
          box.replaceChildren(
            ...list.map((url, i) => el('div', { class: 'img-item' },
              imageInput(url, v => { list[i] = v; setDirty(); }),
              el('div', { class: 'row-actions' },
                i > 0 ? el('button', { type: 'button', class: 'ghost sm', onclick: () => { [list[i - 1], list[i]] = [list[i], list[i - 1]]; setDirty(); draw(); } }, '←') : null,
                el('button', { type: 'button', class: 'ghost sm danger', onclick: () => { list.splice(i, 1); setDirty(); draw(); } }, 'Премахни')))),
            el('div', { class: 'img-item add' }, uploadButton('+ Добави снимка', url => { list.push(url); setDirty(); draw(); }, true)));
        };
        draw();
        wrap.append(box);
        break;
      }
      case 'list': {
        const list = Array.isArray(val) ? val : (obj[def.key] = []);
        const box = el('div', { class: 'list' });
        const draw = () => {
          box.replaceChildren(
            ...list.map((s, i) => el('div', { class: 'list-row' },
              def.multiline
                ? el('textarea', { rows: 2, oninput: e => { list[i] = e.target.value; setDirty(); } }, s)
                : el('input', { value: s, oninput: e => { list[i] = e.target.value; setDirty(); } }),
              el('button', { type: 'button', class: 'ghost sm', title: 'Нагоре', onclick: () => { if (i) { [list[i - 1], list[i]] = [list[i], list[i - 1]]; setDirty(); draw(); } } }, '↑'),
              el('button', { type: 'button', class: 'ghost sm danger', title: 'Изтрий', onclick: () => { list.splice(i, 1); setDirty(); draw(); } }, '✕'))),
            el('button', { type: 'button', class: 'ghost sm', onclick: () => { list.push(''); setDirty(); draw(); setTimeout(() => box.querySelectorAll('input,textarea')[list.length - 1]?.focus()); } }, '+ Добави ред'));
        };
        draw();
        wrap.append(box);
        break;
      }
      case 'object': {
        const o = val && typeof val === 'object' ? val : (obj[def.key] = {});
        const grid = el('div', { class: 'grid nested' });
        def.fields.forEach(f => grid.append(field(f, o)));
        wrap.append(grid);
        break;
      }
      case 'array': {
        const list = Array.isArray(val) ? val : (obj[def.key] = []);
        wrap.append(arrayEditor(list, def, true));
        break;
      }
    }
    return wrap;
  }

  function imageInput(url, onSet) {
    const box = el('div', { class: 'image-input' });
    const preview = el('div', { class: 'preview' });
    const input = el('input', { value: url || '', placeholder: 'Адрес на снимка или качете файл' });
    const showPreview = u => preview.replaceChildren(u ? el('img', { src: u, alt: '', loading: 'lazy', onerror: e => e.target.classList.add('broken') }) : el('span', { class: 'muted' }, 'няма снимка'));
    input.addEventListener('change', () => { onSet(input.value.trim()); showPreview(input.value.trim()); });
    showPreview(url);
    const isPlaceholder = /picsum\.photos/.test(url || '');
    box.append(preview, el('div', { class: 'image-controls' }, input,
      uploadButton('Качи снимка', u => { input.value = u; onSet(u); showPreview(u); }),
      isPlaceholder ? el('small', { class: 'warn' }, 'Временна картинка – сменете с реална снимка') : null));
    return box;
  }

  function uploadButton(text, onUrl, primary) {
    const file = el('input', { type: 'file', accept: 'image/jpeg,image/png,image/webp,image/gif', hidden: true });
    const btn = el('button', { type: 'button', class: primary ? 'secondary' : 'ghost sm', onclick: () => file.click() }, text);
    file.addEventListener('change', async () => {
      if (!file.files[0]) return;
      const fd = new FormData();
      fd.append('file', file.files[0]);
      const old = btn.textContent;
      btn.textContent = 'Качване…';
      btn.disabled = true;
      try { const r = await api('upload', fd, true); onUrl(r.url); }
      catch (err) { alertBox(err.message); }
      finally { btn.textContent = old; btn.disabled = false; file.value = ''; }
    });
    return el('span', {}, btn, file);
  }

  function arrayEditor(list, def, nested) {
    const box = el('div', { class: nested ? 'array nested' : 'array' });
    const titleOf = item => (item[def.titleKey] || '').toString().trim() || '(без заглавие)';
    const draw = () => {
      const filter = nested ? '' : ui.filter.toLowerCase();
      const rows = [];
      let lastGroup = null;
      list.forEach((item, i) => {
        if (filter && !JSON.stringify(item).toLowerCase().includes(filter)) return;
        if (def.groupBy && !filter) {
          const g = item[def.groupBy];
          if (g !== lastGroup) {
            lastGroup = g;
            rows.push(el('h3', { class: 'group' }, content.categories.find(c => c.id === g)?.title || 'Без категория'));
          }
        }
        const key = (nested ? 'n:' : '') + current + ':' + (item.id || i) + ':' + i;
        const details = el('details', { class: 'item', open: ui.open.has(key) });
        details.addEventListener('toggle', () => { details.open ? ui.open.add(key) : ui.open.delete(key); if (details.open && !body.childElementCount) fill(); });
        const titleSpan = el('span', { class: 'item-title' }, titleOf(item));
        const summary = el('summary', {}, titleSpan,
          el('span', { class: 'row-actions', onclick: e => e.preventDefault() },
            el('button', { type: 'button', class: 'ghost sm', title: 'Нагоре', onclick: () => move(i, -1) }, '↑'),
            el('button', { type: 'button', class: 'ghost sm', title: 'Надолу', onclick: () => move(i, 1) }, '↓'),
            el('button', { type: 'button', class: 'ghost sm', title: 'Копие', onclick: () => duplicate(i) }, 'Копие'),
            el('button', { type: 'button', class: 'ghost sm danger', title: 'Изтрий', onclick: () => remove(i) }, 'Изтрий')));
        const body = el('div', { class: 'grid' });
        const fill = () => def.fields.forEach(f => body.append(field(f, item, () => {
          if (f.key === def.titleKey) titleSpan.textContent = titleOf(item);
        })));
        if (details.open) fill();
        details.append(summary, body);
        rows.push(details);
      });
      if (!rows.length) rows.push(el('p', { class: 'muted' }, filter ? 'Няма съвпадения.' : 'Няма записи.'));
      box.replaceChildren(...rows,
        el('button', { type: 'button', class: nested ? 'ghost sm' : 'secondary', onclick: add }, nested ? '+ Добави' : '+ Добави нов запис'));
    };
    const move = (i, d) => { const j = i + d; if (j < 0 || j >= list.length) return; [list[i], list[j]] = [list[j], list[i]]; setDirty(); draw(); };
    const remove = i => { if (confirm(`Да изтрия ли „${titleOf(list[i])}“?`)) { list.splice(i, 1); setDirty(); draw(); } };
    const duplicate = i => {
      const copy = clone(list[i]);
      if ('id' in copy) copy.id = slugify(copy.id + '-kopie');
      if (def.titleKey in copy) copy[def.titleKey] = copy[def.titleKey] + ' (копие)';
      list.splice(i + 1, 0, copy); setDirty(); draw();
    };
    const add = () => {
      const item = {};
      def.fields.forEach(f => {
        item[f.key] = f.type === 'list' || f.type === 'images' || f.type === 'array' ? []
          : f.type === 'bool' ? false : f.type === 'object' ? {} : '';
      });
      if ('id' in item) item.id = 'nov-' + Date.now().toString(36);
      if (def.groupBy && content.categories[0]) item[def.groupBy] = content.categories[0].id;
      list.push(item);
      const key = (nested ? 'n:' : '') + current + ':' + item.id + ':' + (list.length - 1);
      ui.open.add(key);
      setDirty(); draw();
      setTimeout(() => box.querySelectorAll('details.item')[box.querySelectorAll('details.item').length - 1]?.scrollIntoView({ behavior: 'smooth', block: 'center' }));
    };
    draw();
    return box;
  }

  // ---------- views ----------
  function renderTabs() {
    $('#tabs').replaceChildren(...TABS.map(([id, label]) =>
      el('a', { href: '#' + id, class: id === current ? 'active' : '' }, label)));
  }

  function render() {
    renderTabs();
    if (current === 'inquiries') return renderInquiries();
    if (current === 'downloads') return renderDownloads();
    if (current === 'settings') {
      const grid = el('div', { class: 'grid' });
      SETTINGS.forEach(f => grid.append(field(f, content.settings)));
      return app.replaceChildren(el('h2', {}, 'Настройки'), grid);
    }
    if (current === 'tools') return renderTools();
    const def = SCHEMA[current];
    if (!def) { current = 'inquiries'; return render(); }
    const search = el('input', { type: 'search', placeholder: 'Търсене…', value: ui.filter, class: 'search' });
    let editor = arrayEditor(content[current], def, false);
    search.addEventListener('input', () => {
      ui.filter = search.value;
      const fresh = arrayEditor(content[current], def, false);
      editor.replaceWith(fresh);
      editor = fresh;
    });
    app.replaceChildren(el('div', { class: 'section-head' }, el('h2', {}, def.label), search), editor);
  }

  async function renderInquiries() {
    app.replaceChildren(el('h2', {}, 'Запитвания'), el('p', { class: 'muted' }, 'Зареждане…'));
    let list = [];
    try { list = (await api('inquiries')).inquiries; } catch (err) { app.append(el('p', { class: 'error' }, err.message)); return; }
    if (current !== 'inquiries') return;
    const open = list.filter(i => !i.handled).length;
    const labels = { source: 'Източник', company: 'Компания', email: 'Имейл', phone: 'Телефон', employees: 'Брой служители', occasion: 'Повод', quantity: 'Брой подаръци', budget: 'Бюджет', deliveryDate: 'Дата за доставка', lookingFor: 'Какво търсят', catalog: 'Каталог', product: 'Продукт', configuration: 'Конфигурация', personalization: 'Персонализация', message: 'Съобщение', page: 'Страница', referrer: 'Дошъл от', landing: 'Първа страница', utm_source: 'UTM източник', utm_medium: 'UTM канал', utm_campaign: 'UTM кампания', utm_term: 'UTM ключова дума', utm_content: 'UTM съдържание' };
    const STATUSES = ['Ново', 'Изпратена оферта', 'Поръчка', 'Отказ', 'Спам'];
    const statusOf = q => q.status || (q.handled ? 'Изпратена оферта' : 'Ново');
    const csv = () => {
      const cols = ['date', 'status', 'name', ...Object.keys(labels), 'value', 'note'];
      const esc = v => '"' + String(v ?? '').replace(/"/g, '""') + '"';
      const rows = [cols.map(c => esc(labels[c] || ({ date: 'Дата', status: 'Статус', name: 'Име', value: 'Стойност (€)', note: 'Бележка' })[c])).join(',')]
        .concat(list.map(q => cols.map(c => esc(c === 'status' ? statusOf(q) : c === 'date' ? new Date(q.date).toLocaleString('bg-BG') : q[c])).join(',')));
      const a = el('a', { href: URL.createObjectURL(new Blob(['\ufeff' + rows.join('\n')], { type: 'text/csv;charset=utf-8' })), download: 'zapitvania-darinero.csv' });
      document.body.append(a); a.click(); a.remove();
    };
    // Which channels bring inquiries, offers and orders (from UTM tags or the site the person came from).
    const channelOf = q => {
      if (q.utm_source) return [q.utm_source, q.utm_medium].filter(Boolean).join(' / ');
      if (q.gclid) return 'Google Ads';
      if (q.fbclid) return 'Meta (Facebook/Instagram)';
      const r = (q.referrer || '').toLowerCase();
      if (!r) return 'Неизвестен (преди проследяването)';
      if (r === 'директно') return 'Директно / имейл / непознат';
      if (r === 'вътрешна страница') return 'Неизвестен';
      if (/chatgpt|openai|perplexity|claude\.ai|gemini|copilot|you\.com/.test(r)) return 'AI търсачки';
      if (/google\./.test(r)) return 'Google (органично)';
      if (/bing\.|duckduckgo|yahoo/.test(r)) return 'Други търсачки';
      if (/facebook|instagram|fb\.|l\.messenger/.test(r)) return 'Meta (органично)';
      if (/linkedin/.test(r)) return 'LinkedIn';
      return r.split('/')[0];
    };
    const byChannel = {};
    list.filter(q => statusOf(q) !== 'Спам').forEach(q => {
      const c = channelOf(q); const row = byChannel[c] = byChannel[c] || { n: 0, offers: 0, orders: 0, value: 0 };
      row.n++;
      const st = statusOf(q);
      if (st === 'Изпратена оферта' || st === 'Поръчка') row.offers++;
      if (st === 'Поръчка') { row.orders++; row.value += parseFloat(String(q.value || '').replace(',', '.').replace(/\s/g, '')) || 0; }
    });
    const channelRows = Object.entries(byChannel).sort((a, b) => b[1].value - a[1].value || b[1].n - a[1].n);
    const channelTable = channelRows.length ? el('table', { class: 'report' },
      el('thead', {}, el('tr', {}, ['Канал', 'Запитвания', 'Оферти', 'Поръчки', 'Стойност (€)', 'Запитване → поръчка'].map(h => el('th', {}, h)))),
      el('tbody', {}, channelRows.map(([c, s]) => el('tr', {}, [c, s.n, s.offers, s.orders, s.value ? s.value.toLocaleString('bg-BG') : '–', s.n ? Math.round(s.orders / s.n * 100) + '%' : '–'].map(v => el('td', {}, String(v))))))) : null;
    app.replaceChildren(
      el('div', { class: 'section-head' }, el('h2', {}, 'Запитвания'), el('span', { class: 'muted' }, `${list.length} общо, ${open} необработени`),
        list.length ? el('button', { type: 'button', class: 'ghost sm', onclick: csv }, 'Експорт CSV') : null),
      channelTable ? el('details', { class: 'card-plain' }, el('summary', {}, 'Канали: откъде идват запитванията и поръчките'),
        el('p', { class: 'muted' }, 'Сменете статуса на „Изпратена оферта“ или „Поръчка“ и въведете стойността, за да се вижда кои канали носят реални поръчки. Ако е въведен GA4 ключ, тези стъпки се отчитат и в Google Analytics.'), channelTable) : null,
      list.length ? el('div', { class: 'inquiries' }, list.map(q => {
        const card = el('div', { class: 'inquiry' + (q.handled ? ' handled' : '') });
        const toggle = el('select', { onchange: async e => {
          const st = e.target.value;
          try { const res = await api('inquiry-status', { id: q.id, status: st }); q.status = st; q.handled = st !== 'Ново'; card.classList.toggle('handled', q.handled); if (res.hubspot) alertBox('HubSpot: ' + res.hubspot, res.hubspot.startsWith('ОК') ? 'ok' : undefined); }
          catch (err) { alertBox(err.message); e.target.value = statusOf(q); }
        } }, STATUSES.map(st => el('option', { value: st, selected: st === statusOf(q) }, st)));
        const extra = el('div', { class: 'grid nested' },
          el('div', { class: 'field half' }, el('label', {}, 'Стойност на поръчката (€)'), el('input', { value: q.value || '', onchange: async e => { try { await api('inquiry-status', { id: q.id, value: e.target.value }); q.value = e.target.value; } catch (err) { alertBox(err.message); } } })),
          el('div', { class: 'field half' }, el('label', {}, 'Бележка'), el('input', { value: q.note || '', onchange: async e => { try { await api('inquiry-status', { id: q.id, note: e.target.value }); q.note = e.target.value; } catch (err) { alertBox(err.message); } } })));
        card.append(
          el('div', { class: 'inquiry-head' },
            el('strong', {}, q.name || q.email), el('span', { class: 'muted' }, new Date(q.date).toLocaleString('bg-BG')), toggle),
          el('dl', {}, Object.entries(labels).filter(([k]) => q[k]).map(([k, l]) => [
            el('dt', {}, l),
            el('dd', {}, k === 'email' ? el('a', { href: 'mailto:' + q.email }, q.email) : k === 'phone' ? el('a', { href: 'tel:' + q.phone }, q.phone) : q[k]),
          ])), extra);
        return card;
      })) : el('p', { class: 'muted' }, 'Все още няма запитвания от новите форми.'));
  }

  async function renderDownloads() {
    app.replaceChildren(el('h2', {}, 'Изтеглени каталози'), el('p', { class: 'muted' }, 'Зареждане…'));
    let list = [];
    try { list = (await api('downloads')).downloads; } catch (err) { app.append(el('p', { class: 'error' }, err.message)); return; }
    if (current !== 'downloads') return;
    const MC = { sent: 'изпратен в Mailchimp', 'no-consent': 'без съгласие', skipped: 'Mailchimp не е настроен / не е контакт', error: 'грешка' };
    const counts = {};
    list.forEach(d => { counts[d.catalog] = (counts[d.catalog] || 0) + 1; });
    const csv = () => {
      const esc = v => '"' + String(v ?? '').replace(/"/g, '""') + '"';
      const rows = [['Дата', 'Каталог', 'Име', 'Фирма', 'Имейл', 'Съгласие', 'Mailchimp', 'Страница', 'UTM източник', 'UTM кампания'].map(esc).join(',')]
        .concat(list.map(d => [new Date(d.date).toLocaleString('bg-BG'), d.catalog, d.name, d.company, d.email, d.consent ? 'да' : 'не', MC[d.mailchimp] || d.mailchimp, d.page, d.utm_source, d.utm_campaign].map(esc).join(',')));
      const a = el('a', { href: URL.createObjectURL(new Blob(['\ufeff' + rows.join('\n')], { type: 'text/csv;charset=utf-8' })), download: 'izteglyania-katalozi.csv' });
      document.body.append(a); a.click(); a.remove();
    };
    app.replaceChildren(
      el('div', { class: 'section-head' }, el('h2', {}, 'Изтеглени каталози'), el('span', { class: 'muted' }, `${list.length} изтегляния`),
        list.length ? el('button', { type: 'button', class: 'ghost sm', onclick: csv }, 'Експорт CSV') : null),
      Object.keys(counts).length ? el('p', { class: 'muted' }, Object.entries(counts).map(([k, v]) => `${k}: ${v}`).join(' · ')) : null,
      list.length ? el('div', { class: 'inquiries' }, list.map(d => el('div', { class: 'inquiry' },
        el('div', { class: 'inquiry-head' }, el('strong', {}, (d.name || d.email) + (d.company ? ' – ' + d.company : '')), el('span', { class: 'muted' }, new Date(d.date).toLocaleString('bg-BG')),
          d.mailchimp === 'error' && d.consent ? el('button', { type: 'button', class: 'ghost sm', onclick: async e => {
            try { await api('download-retry', { id: d.id }); d.mailchimp = 'sent'; e.target.replaceWith(el('span', { class: 'ok' }, 'изпратен')); }
            catch (err) { alertBox(err.message); }
          } }, 'Изпрати пак в Mailchimp') : null),
        el('dl', {},
          el('dt', {}, 'Каталог'), el('dd', {}, d.catalog || ''),
          el('dt', {}, 'Имейл'), el('dd', {}, el('a', { href: 'mailto:' + d.email }, d.email)),
          el('dt', {}, 'Mailchimp'), el('dd', {}, MC[d.mailchimp] || d.mailchimp || ''),
          d.utm_source ? [el('dt', {}, 'Източник'), el('dd', {}, [d.utm_source, d.utm_medium, d.utm_campaign].filter(Boolean).join(' / '))] : null)))) : el('p', { class: 'muted' }, 'Все още няма изтегляния.'));
  }

  async function renderMailchimp(box) {
    let info = { listId: '', hasKey: false, keyHint: '' };
    try { info = await api('mailchimp-get'); } catch (err) { box.append(el('p', { class: 'error' }, err.message)); return; }
    const form = { apiKey: '', listId: info.listId };
    const result = el('p', { class: 'muted' }, info.hasKey ? 'Ключът е въведен (' + info.keyHint + ').' : 'Още няма въведен ключ – контактите не се изпращат в Mailchimp.');
    box.replaceChildren(
      el('div', { class: 'field half' }, el('label', {}, 'Mailchimp API ключ' + (info.hasKey ? ' (празно = без промяна)' : '')), el('input', { type: 'password', autocomplete: 'off', oninput: e => { form.apiKey = e.target.value.trim(); } })),
      el('div', { class: 'field half' }, el('label', {}, 'ID на аудиторията (Audience ID)'), el('input', { value: info.listId, oninput: e => { form.listId = e.target.value.trim(); } })),
      el('div', { class: 'field' },
        el('button', { type: 'button', class: 'secondary', onclick: async () => { try { await api('mailchimp-save', form); alertBox('Mailchimp настройките са запазени.', 'ok'); renderMailchimp(box); } catch (err) { alertBox(err.message); } } }, 'Запази'),
        ' ',
        el('button', { type: 'button', class: 'ghost sm', onclick: async () => { try { const r = await api('mailchimp-test'); result.textContent = `Връзката работи: аудитория „${r.name}“, ${r.members} контакта.`; result.className = 'ok'; } catch (err) { result.textContent = err.message; result.className = 'error'; } } }, 'Тествай връзката')),
      result);
  }

  async function renderHubspot(box) {
    let info = { hasToken: false, hint: '', mode: 'all' };
    try { info = await api('hubspot-get'); } catch (err) { box.append(el('p', { class: 'error' }, err.message)); return; }
    const form = { token: '', mode: info.mode };
    const result = el('p', { class: 'muted' }, info.hasToken ? 'Ключът е въведен (' + info.hint + ').' : 'Още няма въведен ключ – нищо не се изпраща към HubSpot.');
    box.replaceChildren(
      el('div', { class: 'field half' }, el('label', {}, 'HubSpot Private App ключ (pat-…)' + (info.hasToken ? ' – празно = без промяна' : '')),
        el('input', { type: 'password', autocomplete: 'off', oninput: e => { form.token = e.target.value.trim(); } })),
      el('div', { class: 'field half' }, el('label', {}, 'Какво да се записва в HubSpot'),
        el('select', { onchange: e => { form.mode = e.target.value; } },
          el('option', { value: 'all', selected: info.mode === 'all' }, 'Всичко: всяко запитване става сделка'),
          el('option', { value: 'deals', selected: info.mode === 'deals' }, 'Само сделките: след „Изпратена оферта“ или „Поръчка“'))),
      el('div', { class: 'field' },
        el('button', { type: 'button', class: 'secondary', onclick: async () => { try { await api('hubspot-save', form); alertBox('HubSpot настройките са запазени.', 'ok'); renderHubspot(box); } catch (err) { alertBox(err.message); } } }, 'Запази'),
        ' ',
        el('button', { type: 'button', class: 'ghost sm', onclick: async () => { try { const r = await api('hubspot-test'); result.textContent = `Връзката работи: „${r.pipeline}“, ${r.stages} етапа.`; result.className = 'ok'; } catch (err) { result.textContent = err.message; result.className = 'error'; } } }, 'Тествай връзката')),
      result);
  }

  async function renderAnalytics(box) {
    let info = { hasSecret: false, hint: '' };
    try { info = await api('analytics-get'); } catch (err) { box.append(el('p', { class: 'error' }, err.message)); return; }
    let secret = '';
    box.replaceChildren(
      el('div', { class: 'field' }, el('label', {}, 'GA4 Measurement Protocol API secret' + (info.hasSecret ? ' (въведен ' + info.hint + '; празно и „Запази“ = изтриване)' : '')),
        el('input', { type: 'password', autocomplete: 'off', oninput: e => { secret = e.target.value.trim(); } })),
      el('div', { class: 'field' }, el('button', { type: 'button', class: 'secondary', onclick: async () => { try { await api('analytics-save', { ga4ApiSecret: secret }); alertBox('Запазено.', 'ok'); renderAnalytics(box); } catch (err) { alertBox(err.message); } } }, 'Запази')));
  }

  async function renderTools() {
    const pass = { current: '', new: '', repeat: '' };
    const passForm = el('form', { class: 'grid card-plain', onsubmit: async e => {
      e.preventDefault();
      if (pass.new !== pass.repeat) return alertBox('Новите пароли не съвпадат.');
      try { await api('password', { current: pass.current, new: pass.new }); alertBox('Паролата е сменена.', 'ok'); e.target.reset(); }
      catch (err) { alertBox(err.message); }
    } },
      ...[['current', 'Текуща парола', 'current-password'], ['new', 'Нова парола (поне 10 символа)', 'new-password'], ['repeat', 'Повторете новата', 'new-password']].map(([k, l, ac]) =>
        el('div', { class: 'field half' }, el('label', {}, l), el('input', { type: 'password', autocomplete: ac, required: true, oninput: e => { pass[k] = e.target.value; } }))),
      el('div', { class: 'field' }, el('button', { class: 'secondary' }, 'Смени паролата')));

    const backupsBox = el('div', { class: 'list' }, el('p', { class: 'muted' }, 'Зареждане…'));
    const mcBox = el('div', { class: 'grid card-plain' }, el('p', { class: 'muted' }, 'Зареждане…'));
    const gaBox = el('div', { class: 'grid card-plain' }, el('p', { class: 'muted' }, 'Зареждане…'));
    const hsBox = el('div', { class: 'grid card-plain' }, el('p', { class: 'muted' }, 'Зареждане…'));
    app.replaceChildren(
      el('h2', {}, 'HubSpot'),
      el('p', { class: 'muted' }, 'Сайтът копира запитванията в HubSpot: контакт, фирма и сделка в „Sales Pipeline“. Смяната на статуса тук мести сделката: „Изпратена оферта“ → „Изпратено предложение“, „Поръчка“ → „Спечелена поръчка“ (със стойността), „Отказ“ → „Загубена / отложена“. Посоката е само от сайта към HubSpot. Ключът се пази само на сървъра.'),
      hsBox,
      el('h2', {}, 'Google Analytics – оферти и поръчки'),
      el('p', { class: 'muted' }, 'С този ключ (GA4 → Администриране → Потоци от данни → Measurement Protocol API secrets) статусите „Изпратена оферта“ и „Поръчка“ се отчитат в GA4 като qualify_lead и close_convert_lead със стойността. Пази се само на сървъра.'),
      gaBox,
      el('h2', {}, 'Mailchimp'),
      el('p', { class: 'muted' }, 'Хората, които свалят каталог и отметнат съгласие, влизат в тази аудитория с етикета на каталога. Ключът се пази само на сървъра.'),
      mcBox,
      el('h2', {}, 'Предишни версии'),
      el('p', { class: 'muted' }, 'При всеки запис пазим копие на предишното съдържание (последните 40). Зареждането на стара версия не я публикува, докато не натиснете „Запази промените“.'),
      backupsBox,
      el('h2', {}, 'Смяна на парола'), passForm);
    renderMailchimp(mcBox);
    renderAnalytics(gaBox);
    renderHubspot(hsBox);
    try {
      const { backups } = await api('backups');
      backupsBox.replaceChildren(...(backups.length ? backups.map(name => {
        const m = name.match(/content-(\d{4})(\d{2})(\d{2})-(\d{2})(\d{2})(\d{2})/);
        const when = m ? `${m[3]}.${m[2]}.${m[1]} ${m[4]}:${m[5]}` : name;
        return el('div', { class: 'list-row' }, el('span', {}, 'Версия преди запис от ' + when),
          el('button', { type: 'button', class: 'ghost sm', onclick: async () => {
            if (dirty && !confirm('Имате незапазени промени. Да ги заменя ли с тази версия?')) return;
            try { content = normalize((await api('restore', { name })).content); setDirty(); alertBox('Версията е заредена. Натиснете „Запази промените“, за да я публикувате.', 'ok'); }
            catch (err) { alertBox(err.message); }
          } }, 'Зареди'));
      }) : [el('p', { class: 'muted' }, 'Още няма записани версии.')]));
    } catch (err) { backupsBox.replaceChildren(el('p', { class: 'error' }, err.message)); }
  }

  function normalize(c) {
    c = c || {};
    c.settings = c.settings || {};
    for (const k of Object.keys(SCHEMA)) if (!Array.isArray(c[k])) c[k] = [];
    if (!Array.isArray(c.settings.generalFaqs)) c.settings.generalFaqs = [];
    return c;
  }

  window.addEventListener('hashchange', () => {
    current = location.hash.slice(1) || 'inquiries';
    ui.filter = '';
    render();
    window.scrollTo(0, 0);
  });

  // ---------- boot ----------
  api('load').then(r => {
    content = normalize(r.content);
    base = clone(content);
    rev = r.rev;
    status.textContent = r.customized ? '' : 'Показва се първоначалното съдържание на сайта';
    render();
  }).catch(err => { app.replaceChildren(el('p', { class: 'error' }, 'Неуспешно зареждане: ' + err.message)); });
})();