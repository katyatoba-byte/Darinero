<?php
// Server-side rendering of page text + meta tags + schema.org data, so that
// Google and AI search engines can read every page without running JavaScript.
// React replaces the rendered markup as soon as it starts in the browser.

declare(strict_types=1);
require_once __DIR__ . '/api/_lib.php';

const SITE_URL = 'https://darinero.com';

function e($s): string { return htmlspecialchars((string) $s, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8'); }

// VAT status from the site-wide price note: false = "без ДДС", true = "с ДДС", null = not stated.
function vat_included(string $note): ?bool {
    $n = mb_strtolower($note);
    if (str_contains($n, 'без ддс')) return false;
    if (str_contains($n, 'с ддс') || str_contains($n, 'вкл')) return true;
    return null;
}

function budget_offers(string $b, string $url, ?bool $vat = null): ?array {
    if (!preg_match_all('/\d+(?:[.,]\d+)?/', $b, $m)) return null;
    $n = array_map(fn($x) => (float) str_replace(',', '.', $x), $m[0]);
    $base = ['priceCurrency' => 'EUR', 'url' => $url, 'availability' => 'https://schema.org/InStock'];
    if ($vat !== null) $base['priceSpecification'] = ['@type' => 'PriceSpecification', 'priceCurrency' => 'EUR', 'valueAddedTaxIncluded' => $vat];
    if (count($n) > 1) return ['@type' => 'AggregateOffer', 'lowPrice' => min($n), 'highPrice' => max($n), 'offerCount' => 1] + $base;
    // "от 25 €" or "125+ €" is a starting price, not an exact one.
    if (strpos($b, '+') !== false || preg_match('/(^|\s)от\s/u', mb_strtolower($b))) return ['@type' => 'AggregateOffer', 'lowPrice' => $n[0], 'offerCount' => 1] + $base;
    return ['@type' => 'Offer', 'price' => $n[0]] + $base;
}

// Admin text: blank line = paragraph, lines starting with "- " = list (same rules as src/components/RichText.tsx).
function text_html(string $text): string {
    $h = '';
    foreach (preg_split('/\n\s*\n/u', trim($text)) as $block) {
        $lines = array_values(array_filter(array_map('trim', explode("\n", $block)), 'strlen'));
        if (!$lines) continue;
        if (count(array_filter($lines, fn($l) => str_starts_with($l, '- '))) === count($lines)) {
            $h .= '<ul>' . implode('', array_map(fn($l) => '<li>' . e(substr($l, 2)) . '</li>', $lines)) . '</ul>';
        } else {
            $h .= '<p>' . e(implode(' ', $lines)) . '</p>';
        }
    }
    return $h;
}

function table_html(array $rows): string {
    $data = array_values(array_filter(array_map(fn($r) => array_map('trim', explode('|', (string) $r)), $rows), fn($r) => implode('', $r) !== ''));
    if (count($data) < 2) return '';
    $head = array_shift($data);
    $h = '<table><thead><tr>' . implode('', array_map(fn($c) => '<th>' . e($c) . '</th>', $head)) . '</tr></thead><tbody>';
    foreach ($data as $r) $h .= '<tr>' . implode('', array_map(fn($c) => '<td>' . e($c) . '</td>', $r)) . '</tr>';
    return $h . '</tbody></table>';
}

function item_list(string $name, array $items): array {
    return ['@type' => 'ItemList', 'name' => $name, 'itemListElement' => array_map(fn($it, $i) => ['@type' => 'ListItem', 'position' => $i + 1, 'url' => SITE_URL . $it[1], 'name' => $it[0]], $items, array_keys($items))];
}

function abs_url(string $u): string {
    if ($u === '') return '';
    if (strpos($u, 'picsum.photos') !== false) return 'https://darinero.com/images/koncepcia-vip-shokoladova-kutia.jpg';
    if (preg_match('#^https?://#', $u)) return $u;
    return SITE_URL . '/' . ltrim($u, '/');
}

function trim_text(string $s, int $len = 160): string {
    $s = trim(preg_replace('/\s+/u', ' ', str_replace('•', '', $s)) ?? '');
    return mb_strlen($s) > $len ? rtrim(mb_substr($s, 0, $len - 1)) . '…' : $s;
}

function by_id(array $list, string $id): ?array {
    foreach ($list as $item) if (($item['id'] ?? '') === $id) return $item;
    return null;
}

// Escaped text where [label](/path) becomes a link to another page of the site.
function inline_links(string $s): string {
    return preg_replace('#\[([^\]\[]+)\]\((/(?!/)[A-Za-z0-9/_\-]*)\)#u', '<a href="$2">$1</a>', e($s)) ?? e($s);
}
function strip_links(string $s): string {
    return preg_replace('#\[([^\]\[]+)\]\((/(?!/)[A-Za-z0-9/_\-]*)\)#u', '$1', $s) ?? $s;
}
// "Реализирани проекти" on category and theme pages.
function related_cases_html(array $ids, array $c): string {
    $cases = array_values(array_filter(array_map(fn($cid) => by_id($c['caseStudies'] ?? [], trim((string) $cid)), $ids)));
    if (!$cases) return '';
    return '<h2>Вижте реализиран наш проект</h2><ul>' . implode('', array_map(fn($cs) => '<li><a href="/case-study/' . e($cs['id']) . '">' . e($cs['title'] ?? '') . '</a> – ' . e($cs['shortSummary'] ?? '') . '</li>', $cases)) . '</ul>';
}

// Paragraph text with "•" bullet lines turned into a list. "## " starts a subheading.
function rich_text(string $text): string {
    $out = ''; $list = [];
    $flush = function () use (&$out, &$list) {
        if ($list) { $out .= '<ul>' . implode('', array_map(fn($l) => '<li>' . inline_links($l) . '</li>', $list)) . '</ul>'; $list = []; }
    };
    foreach (preg_split('/\n+/', $text) ?: [] as $line) {
        $line = trim($line);
        if ($line === '') continue;
        if (str_starts_with($line, '•')) { $list[] = trim(mb_substr($line, 1)); continue; }
        $flush();
        if (str_starts_with($line, '## ')) { $out .= '<h3>' . e(trim(substr($line, 3))) . '</h3>'; continue; }
        $out .= '<p>' . inline_links($line) . '</p>';
    }
    $flush();
    return $out;
}

function ul(array $items): string {
    $items = array_filter(array_map(fn($i) => is_array($i) ? trim(($i['name'] ?? '') . (empty($i['description']) ? '' : ' – ' . $i['description'])) : trim((string) $i), $items));
    return $items ? '<ul>' . implode('', array_map(fn($i) => '<li>' . e($i) . '</li>', $items)) . '</ul>' : '';
}

function organization(array $s): array {
    return array_filter([
        '@type' => 'Organization',
        '@id' => SITE_URL . '/#organization',
        'name' => 'DARINERO',
        'legalName' => 'Даринеро ООД',
        'url' => SITE_URL . '/',
        'description' => $s['siteDescription'] ?? '',
        'email' => $s['email'] ?? '',
        'telephone' => preg_replace('/\s+/', '', $s['phone'] ?? ''),
        'alternateName' => 'Даринеро',
        'logo' => ['@type' => 'ImageObject', 'url' => SITE_URL . '/images/darinero-logo.png', 'width' => 512, 'height' => 512],
        'image' => SITE_URL . '/images/darinero-logo.png',
        'address' => ['@type' => 'PostalAddress', 'streetAddress' => 'ул. Котовск 12', 'addressLocality' => 'Русе', 'addressCountry' => 'BG'],
        'contactPoint' => array_filter(['@type' => 'ContactPoint', 'contactType' => 'sales', 'telephone' => preg_replace('/\s+/', '', $s['phone'] ?? ''), 'email' => $s['email'] ?? '', 'areaServed' => 'BG', 'availableLanguage' => 'bg']),
        'areaServed' => ['@type' => 'Country', 'name' => 'България'],
        'knowsAbout' => ['Корпоративни подаръци', 'Подаръчни кутии за служители', 'Коледни подаръци за фирми', 'Welcome kit за нови служители', 'Персонализация с лого'],
        'sameAs' => array_values(array_filter([$s['instagram'] ?? '', $s['facebook'] ?? '', $s['linkedin'] ?? ''])),
    ]);
}

function breadcrumbs(array $trail): array {
    $items = [];
    foreach ($trail as $i => [$name, $path]) {
        $items[] = ['@type' => 'ListItem', 'position' => $i + 1, 'name' => $name, 'item' => SITE_URL . $path];
    }
    return ['@type' => 'BreadcrumbList', 'itemListElement' => $items];
}

function faq_schema(array $faqs): ?array {
    $q = array_values(array_filter($faqs, fn($f) => !empty($f['question']) && !empty($f['answer'])));
    if (!$q) return null;
    return ['@type' => 'FAQPage', 'mainEntity' => array_map(fn($f) => [
        '@type' => 'Question', 'name' => $f['question'],
        'acceptedAnswer' => ['@type' => 'Answer', 'text' => $f['answer']],
    ], $q)];
}

// Categories with their own address instead of /category/<id>. Keep in step with src/paths.ts.
const CATEGORY_PATHS = ['christmas-employees' => '/podaraci-za-sluzhiteli'];

function category_path(string $id): string {
    return CATEGORY_PATHS[$id] ?? '/category/' . $id;
}

// Server-rendered text of src/pages/EmployeeGifts.tsx. Keep the two in step.
function employee_gifts_html(array $cat, array $c): string {
    $h = '<h1>' . e($cat['title']) . '</h1><p>' . e($cat['description'] ?? '') . '</p><h2>Какъв е поводът?</h2><ul>';
    foreach (['Рожден ден' => 'employee-birthday', 'Нов служител' => 'employee-onboarding', 'Годишнина във фирмата' => 'employee-anniversary-event', 'Служител на месеца' => 'employee-of-month', '8 март' => '', 'Коледа' => 'christmas-employees-gifts'] as $title => $pid) {
        if ($pid === '') { $h .= '<li><a href="/korporativni-podaraci-8-mart">' . e($title) . '</a> – Подаръци за служителките</li>'; continue; }
        $p = by_id($c['products'] ?? [], $pid);
        if ($p) $h .= '<li><a href="/product/' . e($pid) . '">' . e($title) . '</a>' . (!empty($p['budget']) ? ' – ' . e($p['budget']) : '') . '</li>';
    }
    $h .= '</ul><p>Още поводи: <a href="/podaraci-za-baba-marta">Баба Марта</a>, <a href="/velikdenski-podaraci">Великден</a>, <a href="/case-study/komplekti-15-septemvri-75-deca">15 септември</a>, <a href="/product/ready-anniversary">Готов комплект „Годишнина“</a></p>';
    $h .= '<h2>Условия накратко</h2><dl><dt>Количество</dt><dd>Обикновено от 15 броя</dd><dt>С ваше лого</dt><dd>Обикновено 1–3 седмици</dd><dt>Без персонализация</dt><dd>До няколко дни</dd><dt>Доставка</dt><dd>До офиса или до дома на всеки</dd></dl>';
    $h .= '<h2>Подаръци, които сме изработили</h2><ul>';
    foreach (['/case-study/komplekti-15-septemvri-75-deca' => 'Комплект за 15 септември', '/case-study/industrialna-kompania-koleda-935-komplekta' => 'Вино, шоколад и дъска с гравирано лого', '/product/zanayatchiyski-bonboni-personaliziran-tag' => 'Бонбони с персонализиран таг', '/case-study/zanayatchiyski-bonboni-koledno-parti' => 'Занаятчийски бонбони с лого', '/case-study/450-korporativni-koledni-podaraka' => 'Вино, шоколад и играчка с лого'] as $u => $l) $h .= '<li><a href="' . e($u) . '">' . e($l) . '</a></li>';
    return $h . '</ul><p><a href="/case-studies">Вижте всички проекти</a> · <a href="/contact">Поискайте оферта</a></p>';
}

function nav_html(): string {
    $links = ['/' => 'Начало', '/kutia-za-ofisa' => 'Кутия за офиса', '/katalozi' => 'Каталог', '/categories' => 'Продукти', '/services' => 'Услуги', '/case-studies' => 'Проекти', '/category/event-boxes' => 'Подаръци за събития', '/about' => 'За нас', '/contact' => 'Контакт'];
    $h = '<nav aria-label="Основна навигация"><ul>';
    foreach ($links as $href => $label) $h .= '<li><a href="' . e($href) . '">' . e($label) . '</a></li>';
    return $h . '</ul></nav>';
}

function footer_html(array $s, array $c = []): string {
    $links = '<li><a href="/kutia-za-ofisa">Кутия за офиса</a></li><li><a href="/podaraci-za-sluzhiteli">Подаръци за служители</a></li>';
    foreach ($c['themePages'] ?? [] as $t) if (!empty($t['id']) && empty($t['hidden']) && ($t['footer'] ?? true) !== false) $links .= '<li><a href="/' . e($t['id']) . '">' . e($t['name'] ?? $t['id']) . '</a></li>';
    $links .= '<li><a href="/category/vip-boxes">VIP подаръци</a></li><li><a href="/resursi">Идеи и съвети</a></li>';
    $legal = '<nav aria-label="Правна информация"><ul><li><a href="/politika-za-poveritelnost">Политика за поверителност</a></li><li><a href="/politika-za-biskvitki">Политика за бисквитки</a></li></ul></nav>';
    return '<footer><nav aria-label="Корпоративни подаръци"><ul>' . $links . '</ul></nav><p><strong>DARINERO</strong> – Даринеро ООД. Корпоративни подаръци и подаръчни кутии.</p>'
        . '<p>Адрес: ' . e($s['address'] ?? '') . ' · Имейл: <a href="mailto:' . e($s['email'] ?? '') . '">' . e($s['email'] ?? '') . '</a>'
        . ' · Телефон: <a href="tel:' . e(preg_replace('/\s+/', '', $s['phone'] ?? '')) . '">' . e($s['phone'] ?? '') . '</a></p>' . $legal . '</footer>';
}

/**
 * Returns ['status', 'title', 'description', 'canonical', 'image', 'html', 'schema' => []]
 */
function render_route(string $path, array $c): array {
    $s = $c['settings'] ?? [];
    $parts = array_values(array_filter(explode('/', trim($path, '/')), 'strlen'));
    $section = $parts[0] ?? '';
    $id = $parts[1] ?? '';
    if ($id === '' && ($own = array_search('/' . $section, CATEGORY_PATHS, true)) !== false) { $section = 'category'; $id = $own; }
    $home = ['Начало', '/'];

    $page = [
        'status' => 200,
        'title' => $s['siteTitle'] ?? 'DARINERO',
        'description' => $s['siteDescription'] ?? '',
        'canonical' => SITE_URL . ($section === '' ? '/' : '/' . implode('/', $parts)),
        'image' => '',
        'type' => 'website',
        'html' => '',
        'schema' => [],
        'hero' => '',
    ];
    $suffix = ' | DARINERO';

    switch ($section) {
        case '':
            // The hero (with the H1 and the LCP image) is rendered by the server in the same markup as src/components/Hero.tsx,
            // so it paints before the JavaScript has loaded. Keep the two in step.
            $page['hero'] = '<section class="relative h-[85vh] w-full flex items-center overflow-hidden bg-navy"><div class="absolute inset-0 z-0">'
                . '<img src="/images/hero-darinero-1600.webp" srcset="/images/hero-darinero-640.webp 640w, /images/hero-darinero-1024.webp 1024w, /images/hero-darinero-1600.webp 1600w" sizes="100vw" width="1600" height="1067" fetchpriority="high" alt="Премиум корпоративен подарък в тъмна опаковка" class="w-full h-full object-cover object-[70%_center] opacity-60">'
                . '<div class="absolute inset-0 bg-gradient-to-r from-navy via-navy/40 to-transparent"></div></div>'
                . '<div class="relative z-10 w-full pt-[60px] md:pt-[70px]"><div class="max-w-[1440px] mx-auto px-6 md:pl-20 lg:pl-32"><div class="max-w-[750px]">'
                . '<h1 class="font-serif text-3xl md:text-[42px] lg:text-[52px] leading-[1.15] font-medium text-white mb-8">Корпоративни подаръци с индивидуален дизайн и персонализация</h1>'
                . '<p class="font-sans text-base md:text-[18px] leading-[1.5] text-white/80 mb-8 font-light max-w-[600px]">Поемаме целия процес – от концепцията и подбора на продукти, през дизайна и персонализацията, до доставката.</p>'
                . '<div><a href="/categories" class="inline-block bg-copper text-white font-semibold py-[16px] px-[40px] rounded-[8px] text-base md:text-lg uppercase tracking-widest">Вижте коледните предложения</a></div>'
                . '</div></div></div></section>';
            $h = '<p>' . e($s['siteDescription'] ?? '') . '</p>';
            $h .= '<h2>Кутия за офиса, доставена всеки месец</h2><p>Определяте месечен бюджет за целия офис. Всеки месец получавате различни продукти според сезона, подбрани и доставени от нас. <a href="/kutia-za-ofisa">Вижте кутията за офиса</a>.</p>';
            $h .= '<h2>Коледни корпоративни подаръци 2026</h2><p>Коледни подаръци за служители и клиенти с вашето лого – от концепция до доставка. <a href="/koledni-podaraci">Вижте коледните предложения</a>.</p>';
            $h .= '<p>Поемаме целия процес – от концепцията и подбора на продукти, през дизайна и персонализацията, до доставката.</p>';
            if (!empty($c['processSteps'])) {
                $h .= '<h2>Как работим</h2><ol>';
                foreach ($c['processSteps'] as $st) $h .= '<li><strong>' . e($st['title'] ?? '') . '</strong> – ' . e($st['description'] ?? '') . '</li>';
                $h .= '</ol>';
            }
            $h .= '<h2>Каталог</h2><ul>';
            foreach ($c['categories'] ?? [] as $cat) $h .= '<li><a href="' . e(category_path($cat['id'])) . '">' . e($cat['title']) . '</a> – ' . e($cat['description'] ?? '') . '</li>';
            $h .= '</ul><h2>Проекти</h2><ul>';
            foreach ($c['caseStudies'] ?? [] as $cs) $h .= '<li><a href="/case-study/' . e($cs['id']) . '">' . e($cs['title']) . '</a> – ' . e($cs['shortSummary'] ?? '') . '</li>';
            $h .= '</ul>';
            $page['html'] = $h;
            $page['schema'][] = ['@type' => 'WebSite', '@id' => SITE_URL . '/#website', 'url' => SITE_URL . '/', 'name' => 'DARINERO', 'inLanguage' => 'bg', 'publisher' => ['@id' => SITE_URL . '/#organization']];
            break;

        case 'categories':
            $page['title'] = 'Корпоративни подаръчни кутии – всички продукти' . $suffix;
            $page['description'] = 'Каталог с корпоративни подаръци и подаръчни кутии: ' . implode(', ', array_map(fn($x) => $x['title'], $c['categories'] ?? [])) . '.';
            $h = '<h1>Корпоративни подаръчни кутии</h1><ul>';
            foreach ($c['categories'] ?? [] as $cat) $h .= '<li><h2><a href="' . e(category_path($cat['id'])) . '">' . e($cat['title']) . '</a></h2><p>' . e($cat['description'] ?? '') . '</p></li>';
            $page['html'] = $h . '</ul>';
            $page['schema'][] = breadcrumbs([$home, ['Каталог', '/categories']]);
            $page['schema'][] = item_list('Корпоративни подаръчни кутии', array_map(fn($x) => [$x['title'], category_path($x['id'])], $c['categories'] ?? []));
            break;

        case 'category':
            $cat = by_id($c['categories'] ?? [], $id);
            if (!$cat) break;
            $products = array_values(array_filter($c['products'] ?? [], fn($p) => ($p['categoryId'] ?? '') === $id));
            $page['title'] = (($cat['seoTitle'] ?? '') !== '' ? $cat['seoTitle'] : $cat['title']) . $suffix;
            $page['description'] = trim_text((string) (($cat['metaDescription'] ?? '') !== '' ? $cat['metaDescription'] : ($cat['description'] ?? ''))) ?: $page['description'];
            $page['image'] = abs_url($cat['image'] ?? '');
            $h = '<h1>' . e($cat['title']) . '</h1><p>' . e($cat['description'] ?? '') . '</p>';
            foreach (preg_split('/\n\s*\n/u', trim((string) ($cat['longDescription'] ?? ''))) as $para) if (trim($para) !== '') $h .= '<p>' . e(trim($para)) . '</p>';
            $h .= '<ul>';
            foreach ($products as $p) $h .= '<li><h2><a href="/product/' . e($p['id']) . '">' . e($p['title']) . '</a></h2><p>' . e($p['positioning'] ?? '') . '</p></li>';
            $page['html'] = $id === 'christmas-employees' ? employee_gifts_html($cat, $c) : $h . '</ul>' . related_cases_html($cat['relatedCaseStudies'] ?? [], $c);
            $page['schema'][] = breadcrumbs([$home, ['Каталог', '/categories'], [$cat['title'], category_path($id)]]);
            $page['schema'][] = ['@type' => 'ItemList', 'name' => $cat['title'], 'itemListElement' => array_map(fn($p, $i) => ['@type' => 'ListItem', 'position' => $i + 1, 'url' => SITE_URL . '/product/' . $p['id'], 'name' => $p['title']], $products, array_keys($products))];
            break;

        case 'product':
            $p = by_id($c['products'] ?? [], $id);
            if (!$p) break;
            $cat = by_id($c['categories'] ?? [], (string) ($p['categoryId'] ?? ''));
            $page['title'] = (($p['seoTitle'] ?? '') !== '' ? $p['seoTitle'] : $p['title']) . $suffix;
            $page['description'] = ($p['metaDescription'] ?? '') !== '' ? trim_text((string) $p['metaDescription']) : trim_text(($p['positioning'] ?? '') . '. ' . ($p['description'] ?? ''));
            $page['image'] = abs_url($p['images'][0] ?? '');
            $facts = [
                'Цена на брой' => trim(($p['budget'] ?? '') . ((($p['budget'] ?? '') !== '' && ($s['priceVatNote'] ?? '') !== '') ? ' ' . $s['priceVatNote'] : '')),
                'Минимално количество' => $p['minQuantity'] ?? '', 'Срок за изработка' => $p['leadTime'] ?? '',
                'Персонализация' => $p['personalizationType'] ?? '',
                'Доставка' => !empty($p['individualDelivery']) ? 'До вашия офис или до всеки получател в страната' : 'До вашия офис',
                'Опаковка' => $p['boxStyle'] ?? '', 'Повод' => $p['occasionType'] ?? '', 'Подходящо за' => $p['suitableFor'] ?? '',
            ];
            $h = '<h1>' . e($p['title']) . '</h1>';
            if (!empty($p['positioning'])) $h .= '<p><strong>' . e($p['positioning']) . '</strong></p>';
            $h .= rich_text((string) ($p['description'] ?? ''));
            $h .= '<h2>Основна информация</h2><dl>';
            foreach ($facts as $k => $v) if ($v !== '') $h .= '<dt>' . e($k) . '</dt><dd>' . e($v) . '</dd>';
            $h .= '</dl>';
            if (!empty($p['defaultItems'])) $h .= '<h2>Какво включва кутията</h2>' . ul($p['defaultItems']);
            if (!empty($p['optionalItems'])) $h .= '<h2>Допълнителни продукти по избор</h2>' . ul($p['optionalItems']);
            if (!empty($p['personalizationOptions'])) $h .= '<h2>Опции за персонализация</h2>' . ul($p['personalizationOptions']);
            if (!empty($p['brandingDescription'])) $h .= '<h2>Брандиране</h2>' . rich_text((string) $p['brandingDescription']);
            if (!empty($p['suitableForList'])) $h .= '<h2>Подходящо за</h2>' . ul($p['suitableForList']);
            if (!empty($p['whyChooseList'])) $h .= '<h2>Защо да изберете този подарък</h2>' . ul($p['whyChooseList']);
            if (!empty($p['technicalSpecs'])) {
                $h .= '<h2>Характеристики</h2><dl>';
                foreach ($p['technicalSpecs'] as $sp) $h .= '<dt>' . e($sp['label'] ?? '') . '</dt><dd>' . e($sp['value'] ?? '') . '</dd>';
                $h .= '</dl>';
            }
            $minN = preg_match('/\d+/', (string) ($p['minQuantity'] ?? ''), $mm) ? (int) $mm[0] : 0;
            $general = [];
            foreach ($s['generalFaqs'] ?? [] as $f) {
                $q = mb_strtolower((string) ($f['question'] ?? ''));
                if (str_contains($q, 'минимал')) { $general[] = !empty($p['minQuantity']) ? ['question' => $f['question'], 'answer' => 'Минималното количество за „' . $p['title'] . '“ е ' . $p['minQuantity'] . '.'] : $f; continue; }
                if (str_contains($q, 'по-малко от')) { if ($minN > 1) $general[] = ['question' => 'Мога ли да поръчам по-малко от ' . $minN . ' броя?', 'answer' => $f['answer'] ?? '']; continue; }
                if (str_contains($q, 'изработка') || str_contains($q, 'срок')) { $general[] = !empty($p['leadTime']) ? ['question' => $f['question'], 'answer' => 'Срокът за изработка на „' . $p['title'] . '“ е ' . $p['leadTime'] . '. При голямо количество или сложна персонализация ще ви потвърдим точния срок в офертата.'] : $f; continue; }
                $general[] = $f;
            }
            $faqs = array_merge($p['faqs'] ?? [], $general);
            if ($faqs) {
                $h .= '<h2>Често задавани въпроси</h2>';
                foreach ($faqs as $f) $h .= '<h3>' . e($f['question'] ?? '') . '</h3><p>' . e($f['answer'] ?? '') . '</p>';
            }
            $relp = array_slice(array_values(array_filter($c['products'] ?? [], fn($x) => ($x['id'] ?? '') !== $id && ($x['categoryId'] ?? '') === ($p['categoryId'] ?? ''))), 0, 3);
            if ($relp) {
                $h .= '<h2>Свързани предложения</h2><ul>';
                foreach ($relp as $rp) $h .= '<li><a href="/product/' . e($rp['id']) . '">' . e($rp['title'] ?? '') . '</a>' . (!empty($rp['budget']) ? ' – ' . e($rp['budget']) : '') . '</li>';
                $h .= '</ul>';
            }
            $picked = array_values(array_filter(array_map(fn($cid) => by_id($c['caseStudies'] ?? [], trim((string) $cid)), $p['relatedCaseStudies'] ?? [])));
            $cases = array_slice($picked ?: ($c['caseStudies'] ?? []), 0, 2);
            if ($cases) {
                $h .= '<h2>Реализирани проекти</h2><ul>';
                foreach ($cases as $cs) $h .= '<li><a href="/case-study/' . e($cs['id']) . '">' . e($cs['title'] ?? '') . '</a> – ' . e($cs['shortSummary'] ?? '') . '</li>';
                $h .= '</ul>';
            }
            $h .= '<p><a href="/contact">Поискайте оферта за този подарък</a></p>';
            $page['html'] = $h;
            $trail = [$home, ['Каталог', '/categories']];
            if ($cat) $trail[] = [$cat['title'], category_path($cat['id'])];
            $trail[] = [$p['title'], '/product/' . $id];
            $page['schema'][] = breadcrumbs($trail);
            $page['schema'][] = array_filter([
                '@type' => 'Product', 'name' => $p['title'], 'description' => trim_text((string) ($p['description'] ?? ''), 500),
                'image' => array_values(array_filter(array_map('abs_url', $p['images'] ?? []))),
                'brand' => ['@type' => 'Brand', 'name' => 'DARINERO'], 'category' => $cat['title'] ?? null,
                'offers' => budget_offers((string) ($p['budget'] ?? ''), SITE_URL . '/product/' . $id, vat_included((string) ($s['priceVatNote'] ?? ''))),
            'url' => SITE_URL . '/product/' . $id,
            ]);
            if ($fq = faq_schema($faqs)) $page['schema'][] = $fq;
            break;

        case 'case-studies':
            $page['title'] = 'Реализирани проекти за корпоративни подаръци' . $suffix;
            $page['description'] = 'Реални проекти на DARINERO за корпоративни подаръци: ' . implode(', ', array_filter(array_map(fn($x) => $x['client'] ?? '', $c['caseStudies'] ?? []))) . '.';
            $h = '<h1>Реализирани проекти за корпоративни подаръци</h1><p>Реални истории за мащабни проекти, кратки срокове и безкомпромисно качество.</p><ul>';
            foreach ($c['caseStudies'] ?? [] as $cs) $h .= '<li><h2><a href="/case-study/' . e($cs['id']) . '">' . e($cs['title']) . '</a></h2><p>' . e($cs['shortSummary'] ?? '') . '</p></li>';
            $page['html'] = $h . '</ul>';
            $page['schema'][] = breadcrumbs([$home, ['Проекти', '/case-studies']]);
            $page['schema'][] = item_list('Реализирани проекти', array_map(fn($x) => [$x['title'], '/case-study/' . $x['id']], $c['caseStudies'] ?? []));
            break;

        case 'case-study':
            $cs = by_id($c['caseStudies'] ?? [], $id);
            if (!$cs) break;
            $page['title'] = (trim((string) ($cs['seoTitle'] ?? '')) !== '' ? $cs['seoTitle'] : $cs['title']) . $suffix;
            $page['description'] = trim_text((string) ($cs['metaDescription'] ?? '')) ?: trim_text($cs['shortSummary'] ?? '') ?: trim_text((string) ($cs['summary'] ?? ''));
            $page['image'] = abs_url($cs['image'] ?? ($cs['cardImage'] ?? ''));
            $page['type'] = 'article';
            $h = '<article><h1>' . e($cs['title']) . '</h1>';
            if (!empty($cs['subtitle'])) $h .= '<p><em>' . e($cs['subtitle']) . '</em></p>';
            $facts = ['Клиент' => $cs['client'] ?? '', 'Индустрия' => $cs['industry'] ?? '', 'Повод' => $cs['occasion'] ?? '', 'Обем' => $cs['quantity'] ?? ''];
            $h .= '<dl>';
            foreach ($facts as $k => $v) if ($v !== '') $h .= '<dt>' . e($k) . '</dt><dd>' . e($v) . '</dd>';
            $h .= '</dl>';
            $ttl = fn(string $k, string $d) => '<h2>' . e(trim((string) ($cs[$k] ?? '')) ?: $d) . '</h2>';
            $h .= $ttl('summaryTitle', 'Резюме') . rich_text((string) ($cs['summary'] ?? ''));
            $h .= $ttl('challengeTitle', 'Предизвикателството') . rich_text((string) ($cs['challenge'] ?? ''));
            $h .= $ttl('solutionTitle', 'Нашето решение') . rich_text((string) ($cs['solution'] ?? ''));
            if (!empty($cs['results'])) $h .= $ttl('resultsTitle', 'Резултати и въздействие') . ul($cs['results']);
            if (!empty($cs['services'])) $h .= '<h2>Какво направихме</h2>' . ul($cs['services']);
            $events = array_values(array_filter(array_map('trim', $cs['events'] ?? []), 'strlen'));
            if ($events) $h .= $ttl('eventsTitle', 'За какви поводи е подходящо') . '<ul>' . implode('', array_map(fn($x) => '<li>' . inline_links($x) . '</li>', $events)) . '</ul>' . rich_text((string) ($cs['eventsNote'] ?? ''));
            $faqs = array_values(array_filter($cs['faqs'] ?? [], fn($f) => !empty($f['question']) && !empty($f['answer'])));
            if ($faqs) {
                $h .= '<h2>Често задавани въпроси</h2>';
                foreach ($faqs as $f) $h .= '<h3>' . e($f['question']) . '</h3>' . rich_text((string) $f['answer']);
                if ($fq = faq_schema(array_map(fn($f) => ['question' => $f['question'], 'answer' => strip_links((string) $f['answer'])], $faqs))) $page['schema'][] = $fq;
            }
            if (!empty($cs['testimonial']['text'])) {
                $h .= '<blockquote><p>' . e($cs['testimonial']['text']) . '</p><footer>' . e(trim(($cs['testimonial']['author'] ?? '') . ', ' . ($cs['testimonial']['company'] ?? ''), ', ')) . '</footer></blockquote>';
            }
            if (!empty($cs['feedbackText']) || !empty($cs['feedbackImages'])) {
                $h .= '<h2>Обратна връзка от клиента</h2>';
                if (!empty($cs['feedbackText'])) $h .= '<blockquote><p>' . nl2br(e($cs['feedbackText'])) . '</p></blockquote>';
                foreach (($cs['feedbackImages'] ?? []) as $fi) $h .= '<img src="' . e($fi) . '" alt="Обратна връзка от клиента" loading="lazy">';
            }
            $imgs = array_values(array_unique(array_filter(array_merge([$cs['image'] ?? ''], $cs['gallery'] ?? []))));
            $alts = [];
            if (!empty($cs['image'])) $alts[$cs['image']] = $cs['imageAlt'] ?? '';
            foreach ($cs['gallery'] ?? [] as $i => $src) $alts[$src] = ($alts[$src] ?? '') ?: ($cs['galleryAlts'][$i] ?? '');
            foreach ($imgs as $i => $src) $h .= '<figure><img src="' . e($src) . '" alt="' . e(($alts[$src] ?? '') ?: $cs['title'] . ' – снимка ' . ($i + 1)) . '" loading="lazy"></figure>';
            if ($imgs) $page['schema'][] = ['@type' => 'ImageGallery', 'name' => $cs['title'], 'image' => array_map('abs_url', $imgs)];
            if (!empty($cs['ctaBottomTitle'])) $h .= '<h2>' . e($cs['ctaBottomTitle']) . '</h2>' . rich_text((string) ($cs['ctaBottomText'] ?? ''));
            $page['html'] = $h . '<p><a href="/contact">' . e(($cs['ctaBottom'] ?? '') ?: 'Искате подобен резултат? Изпратете запитване') . '</a></p></article>';
            $page['schema'][] = breadcrumbs([$home, ['Проекти', '/case-studies'], [$cs['title'], '/case-study/' . $id]]);
            $page['schema'][] = array_filter([
                '@type' => 'Article', 'headline' => mb_substr($cs['title'], 0, 110), 'description' => $page['description'],
                'image' => $page['image'] ?: null, 'inLanguage' => 'bg',
                'author' => ['@id' => SITE_URL . '/#organization'], 'publisher' => ['@id' => SITE_URL . '/#organization'],
                'mainEntityOfPage' => SITE_URL . '/case-study/' . $id,
                'about' => !empty($cs['client']) ? ['@type' => 'Organization', 'name' => $cs['client']] : null,
                'keywords' => implode(', ', array_filter(['корпоративни подаръци', $cs['occasion'] ?? '', $cs['industry'] ?? ''])),
            ]);
            break;

        case 'concepts':
            $page['title'] = 'Концепции за корпоративни подаръци' . $suffix;
            $page['description'] = 'Концепции за корпоративни подаръци: ' . implode(', ', array_map(fn($x) => $x['title'], $c['concepts'] ?? [])) . '.';
            $h = '<h1>Концепции за корпоративни подаръци</h1><ul>';
            foreach ($c['concepts'] ?? [] as $x) $h .= '<li><h2>' . e($x['title']) . '</h2><p>' . e($x['description'] ?? '') . '</p></li>';
            $page['html'] = $h . '</ul>';
            $page['schema'][] = breadcrumbs([$home, ['Концепции', '/concepts']]);
            break;

        case 'services':
            $page['title'] = 'Дизайн, брандиране и доставка на корпоративни подаръци' . $suffix;
            $page['description'] = 'Услуги на DARINERO: ' . implode(', ', array_map(fn($x) => $x['title'], $c['services'] ?? [])) . '.';
            $h = '<h1>Услуги за корпоративни подаръци – дизайн, брандиране и доставка</h1>';
            foreach ($c['services'] ?? [] as $sv) {
                $h .= '<section><h2>' . e($sv['title']) . '</h2><p>' . e($sv['description'] ?? '') . '</p><dl>';
                foreach (['Кога' => $sv['useCase'] ?? '', 'Стойност' => $sv['value'] ?? '', 'Бюджет' => $sv['budget'] ?? ''] as $k => $v) if ($v !== '') $h .= '<dt>' . e($k) . '</dt><dd>' . e($v) . '</dd>';
                $h .= '</dl></section>';
                $page['schema'][] = ['@type' => 'Service', 'name' => $sv['title'], 'description' => $sv['description'] ?? '', 'provider' => ['@id' => SITE_URL . '/#organization'], 'areaServed' => 'BG'];
            }
            $page['html'] = $h;
            $page['schema'][] = breadcrumbs([$home, ['Услуги', '/services']]);
            break;

        case 'about':
            $page['title'] = 'За нас – партньор за корпоративни подаръци' . $suffix;
            $page['description'] = 'DARINERO (Даринеро ООД) – партньор за корпоративни подаръци: концепция, подбор на продукти, персонализация с лого и доставка.';
            $page['html'] = '<h1>За DARINERO – партньор за корпоративни подаръци</h1><p>' . e($page['description']) . '</p><p>Офис и склад: ' . e($s['address'] ?? '') . '.</p>';
            $page['schema'][] = breadcrumbs([$home, ['За нас', '/about']]);
            $page['schema'][] = ['@type' => 'AboutPage', 'url' => SITE_URL . '/about', 'about' => ['@id' => SITE_URL . '/#organization']];
            break;

        // Keep in step with src/pages/OfficeBox.tsx.
        case 'kutia-za-ofisa':
            if ($id !== '') break;
            $page['title'] = 'Кутия за офиса с месечна доставка' . $suffix;
            $page['description'] = 'Определяте месечен бюджет и всеки месец получавате различни сезонни продукти за целия офис. Поискайте месечен план от DARINERO.';
            $page['image'] = SITE_URL . '/images/event-zavarshen-proekt.jpg';
            $faqs = [
                ['question' => 'Колко струва кутията за офиса?', 'answer' => 'Колкото решите. Вие определяте месечния бюджет за целия офис, а ние подбираме продуктите в неговите рамки. Изпращаме конкретно предложение до 1 работен ден.'],
                ['question' => 'Еднакво ли е съдържанието всеки месец?', 'answer' => 'Не. Всеки месец избираме различни продукти според сезона. Ако екипът си хареса нещо, кажете ни и ще го включим отново.'],
                ['question' => 'Може ли кутията да е с нашето лого?', 'answer' => 'Да. Можем да добавим логото ви върху кутията, картичката или етикетите. Уточняваме вариантите в офертата.'],
                ['question' => 'Можем ли да добавим и подаръци за рождени дни?', 'answer' => 'Да. Подаръците за рождени дни, нови служители, лични поводи, клиенти и партньори могат да вървят заедно с кутията за офиса или отделно.'],
            ];
            $h = '<h1>Кутия за офиса, доставена всеки месец</h1><p>Определяте месечен бюджет за целия офис. Всеки месец получавате различни продукти според сезона, подбрани и доставени от нас.</p>'
                . '<h2>Различна кутия за всеки сезон</h2><ul><li><strong>Зима</strong> – Чай, горещ шоколад, мед, подправки и сладки за студените дни.</li><li><strong>Пролет</strong> – Билкови чайове, ядки, сушени плодове и свежи вкусове.</li><li><strong>Лято</strong> – Студен чай, сиропи, лимонади и леки закуски за споделяне.</li><li><strong>Есен</strong> – Прясно изпечено кафе, сладка, бисквити и домашни вкусове.</li></ul>'
                . '<h2>Как работи</h2><ol><li><strong>Определяте месечен бюджет</strong> – Една сума за целия офис. Казвате ни и колко сте, какво обичате и какво не бива да има.</li><li><strong>Ние избираме продуктите</strong> – Всеки месец подбираме различни неща според сезона, в рамките на бюджета ви.</li><li><strong>Доставяме в офиса</strong> – Кутията пристига всеки месец, без да поръчвате отново.</li></ol>'
                . '<h2>Подаръци за екипа и партньорите, през цялата година</h2><ul><li><strong>Рождени дни</strong> – Подарък за всеки колега, с картичка с неговото име.</li><li><strong>Нови служители</strong> – Кутия за добре дошли за първия работен ден.</li><li><strong>Лични поводи</strong> – Юбилей във фирмата, сватба, бебе или пенсиониране.</li><li><strong>Клиенти и партньори</strong> – Нов договор, благодарност или годишнина от съвместната работа. <a href="/podaraci-za-klienti">За клиенти</a>, <a href="/podaraci-za-partnyori">За партньори</a></li></ul><ul><li><strong>12 €</strong> без ДДС – Жест. Малък знак на внимание с картичка.</li><li><strong>20 €</strong> без ДДС – Внимание. Комплект от няколко продукта в подаръчна кутия.</li><li><strong>35 €</strong> без ДДС – Специален повод. По-богата кутия за юбилеи и важни моменти.</li></ul>'
                . '<h2>Често задавани въпроси</h2>';
            foreach ($faqs as $f) $h .= '<h3>' . e($f['question']) . '</h3><p>' . e($f['answer']) . '</p>';
            $page['html'] = $h . '<p><a href="/contact">Поискайте месечен план</a></p>';
            $page['schema'][] = breadcrumbs([$home, ['Кутия за офиса', '/kutia-za-ofisa']]);
            $page['schema'][] = ['@type' => 'Service', 'name' => 'Месечна кутия за офиса', 'description' => $page['description'], 'url' => SITE_URL . '/kutia-za-ofisa', 'provider' => ['@id' => SITE_URL . '/#organization'], 'areaServed' => 'BG'];
            $page['schema'][] = faq_schema($faqs);
            break;

        case 'katalozi':
            if ($id !== '') break;
            $active = array_values(array_filter($c['catalogs'] ?? [], fn($x) => ($x['status'] ?? '') === 'active'));
            $page['title'] = 'Каталози с корпоративни подаръци – идеи и цени' . $suffix;
            $page['description'] = 'Разгледайте каталозите на Darinero с готови и персонализирани корпоративни подаръци за Коледа, 8 март, onboarding и бизнес партньори.';
            $h = '<h1>Каталози с корпоративни подаръци</h1><p>Разгледайте готовите ни предложения или ни разкажете какъв подарък търсите. Ще подготвим решение според вашия бюджет, повод и количество — с вашето лого или без него.</p><ul>';
            foreach ($active as $cat) {
                $h .= '<li><h2>' . e($cat['title'] ?? '') . '</h2><p>' . e($cat['description'] ?? '') . '</p>'
                    . (!empty($cat['priceRange']) ? '<p>Цени: ' . e($cat['priceRange']) . '</p>' : '')
                    . (($dest = (string) (($cat['link'] ?? '') !== '' ? $cat['link'] : ($cat['occasion'] ?? ''))) !== '' ? '<p><a href="/' . e($dest) . '">Вижте комплектите</a></p>' : '') . '</li>';
            }
            $page['html'] = $h . '</ul><p><a href="/contact">Поискайте оферта</a></p>';
            if (!empty($active[0]['cover'])) $page['image'] = abs_url($active[0]['cover']);
            $page['schema'][] = breadcrumbs([$home, ['Каталози', '/katalozi']]);
            $page['schema'][] = ['@type' => 'CollectionPage', 'url' => SITE_URL . '/katalozi', 'name' => 'Каталози с корпоративни подаръци', 'hasPart' => array_map(fn($x) => array_filter(['@type' => 'DigitalDocument', 'name' => $x['title'] ?? '', 'description' => $x['description'] ?? '', 'encodingFormat' => 'application/pdf', 'image' => !empty($x['cover']) ? abs_url($x['cover']) : null]), $active)];
            break;

        case 'resursi':
            $list = array_values(array_filter($c['resources'] ?? [], fn($x) => !empty($x['id']) && empty($x['hidden'])));
            if ($id === '') {
                $page['title'] = 'Идеи и съвети за корпоративни подаръци' . $suffix;
                $page['description'] = 'Конкретни отговори за корпоративните подаръци: цени и бюджети, срокове за брандиране, доставка до много адреси, годишно планиране. Основани на реални поръчки.';
                $h = '<h1>Идеи и съвети за корпоративни подаръци</h1><p>' . e($page['description']) . '</p><ul>';
                foreach ($list as $r) $h .= '<li><h2><a href="/resursi/' . e($r['id']) . '">' . e($r['title'] ?? '') . '</a></h2><p>' . e($r['answer'] ?? '') . '</p></li>';
                $page['html'] = $h . '</ul>';
                $page['schema'][] = breadcrumbs([$home, ['Идеи и съвети', '/resursi']]);
                $page['schema'][] = item_list('Идеи и съвети', array_map(fn($x) => [$x['title'] ?? '', '/resursi/' . $x['id']], $list));
                break;
            }
            $r = by_id($list, $id);
            if (!$r) break;
            $page['title'] = (($r['seoTitle'] ?? '') !== '' ? $r['seoTitle'] : ($r['title'] ?? '')) . $suffix;
            $page['description'] = trim_text((string) (($r['metaDescription'] ?? '') !== '' ? $r['metaDescription'] : ($r['answer'] ?? '')));
            $page['type'] = 'article';
            if (!empty($r['image'])) $page['image'] = abs_url($r['image']);
            $author = ($r['author'] ?? '') !== '' ? $r['author'] : 'Екипът на DARINERO';
            $h = '<article><h1>' . e($r['title'] ?? '') . '</h1><p>' . e($author) . ' · Обновено: <time datetime="' . e($r['updated'] ?? '') . '">' . e($r['updated'] ?? '') . '</time></p>';
            if (!empty($r['answer'])) $h .= '<p><strong>Кратък отговор:</strong> ' . e($r['answer']) . '</p>';
            foreach ($r['sections'] ?? [] as $sec) {
                if (!empty($sec['heading'])) $h .= '<h2>' . e($sec['heading']) . '</h2>';
                $h .= text_html((string) ($sec['text'] ?? '')) . table_html($sec['table'] ?? []);
            }
            $h .= '</article>';
            $links = [];
            foreach ($r['relatedThemes'] ?? [] as $tid) if ($t = by_id($c['themePages'] ?? [], trim((string) $tid))) $links[] = '<a href="/' . e($t['id']) . '">' . e($t['name'] ?? '') . '</a>';
            foreach ($r['relatedProducts'] ?? [] as $pid) if ($pp = by_id($c['products'] ?? [], trim((string) $pid))) $links[] = '<a href="/product/' . e($pp['id']) . '">' . e($pp['title'] ?? '') . '</a>';
            foreach ($r['relatedCaseStudies'] ?? [] as $cid) if ($cs = by_id($c['caseStudies'] ?? [], trim((string) $cid))) $links[] = '<a href="/case-study/' . e($cs['id']) . '">' . e($cs['title'] ?? '') . '</a>';
            if ($links) $h .= '<h2>Свързани предложения и проекти</h2><ul><li>' . implode('</li><li>', $links) . '</li></ul>';
            $faqs = array_values(array_filter($r['faqs'] ?? [], fn($f) => !empty($f['question']) && !empty($f['answer'])));
            if ($faqs) {
                $h .= '<h2>Често задавани въпроси</h2>';
                foreach ($faqs as $f) $h .= '<h3>' . e($f['question']) . '</h3><p>' . e($f['answer']) . '</p>';
                if ($fq = faq_schema($faqs)) $page['schema'][] = $fq;
            }
            $page['html'] = $h . '<p><a href="/contact">Поискайте оферта</a></p>';
            $page['schema'][] = breadcrumbs([$home, ['Идеи и съвети', '/resursi'], [$r['title'] ?? '', '/resursi/' . $id]]);
            $page['schema'][] = array_filter([
                '@type' => 'Article', 'headline' => mb_substr((string) ($r['title'] ?? ''), 0, 110), 'description' => $page['description'],
                'image' => $page['image'] ?: SITE_URL . '/images/koncepcia-vip-shokoladova-kutia.jpg', 'inLanguage' => 'bg',
                'datePublished' => $r['published'] ?? ($r['updated'] ?? null), 'dateModified' => $r['updated'] ?? null,
                'author' => ['@type' => 'Organization', 'name' => $author, 'url' => SITE_URL . '/about'],
                'publisher' => ['@id' => SITE_URL . '/#organization'], 'mainEntityOfPage' => SITE_URL . '/resursi/' . $id,
            ]);
            break;

        case 'politika-za-poveritelnost':
            if ($id !== '') break;
            $page['title'] = 'Политика за поверителност' . $suffix;
            $page['description'] = 'Как Даринеро ООД събира, използва и пази личните данни от формите за запитване, каталог и бюлетин, и какви са вашите права.';
            $admin = 'Даринеро ООД' . (($s['companyId'] ?? '') !== '' ? ', ЕИК ' . e($s['companyId']) : '') . ', ' . e($s['address'] ?? '') . ', ' . e($s['email'] ?? '');
            $page['html'] = '<h1>Политика за поверителност</h1>'
                . (($s['privacyUpdated'] ?? '') !== '' ? '<p>Последна промяна: ' . e($s['privacyUpdated']) . '</p>' : '')
                . '<h2>Кой обработва данните ви</h2><p>Администратор на личните данни е ' . $admin . '.</p>'
                . '<h2>Какви данни събираме</h2><p>От формите за запитване и оферта: име, фирма, служебен имейл, телефон и информацията за поръчката. При изтегляне на каталог: име, фирма и имейл. При абонамент: имейл. Към формите – IP адрес и час на изпращане (за защита от спам) и откъде сте дошли на сайта. Статистика и реклама – само със съгласие в банера за бисквитки.</p>'
                . '<h2>Цели и правни основания</h2><ul><li>Отговор на запитване, каталог и оферта – чл. 6, ал. 1, б. „б“ от GDPR.</li><li>Изпълнение на поръчка и фактуриране – чл. 6, ал. 1, б. „б“ и „в“.</li><li>Имейл бюлетин – само със съгласие, чл. 6, ал. 1, б. „а“.</li><li>Защита от спам и анализ на каналите за запитвания – законен интерес, чл. 6, ал. 1, б. „е“.</li><li>Статистика и реклама чрез бисквитки – само със съгласие.</li></ul>'
                . '<h2>С кого споделяме данните</h2><p>Не продаваме лични данни. Обработващи: Jump.bg (хостинг, ЕС), HubSpot (CRM), Mailchimp (бюлетин, при съгласие), Google и Meta (статистика и реклама, при съгласие), куриери и счетоводна фирма. Предаването към САЩ е по EU-U.S. Data Privacy Framework или стандартни договорни клаузи.</p>'
                . '<h2>Срокове</h2><ul><li>Запитвания без поръчка – до 3 години от последния контакт.</li><li>Клиенти, поръчки и фактури – според закона (счетоводни документи до 10 години).</li><li>Бюлетин – до отписване.</li><li>IP адреси към формите – до 12 месеца.</li></ul>'
                . '<h2>Вашите права</h2><p>Достъп, коригиране, изтриване, ограничаване, преносимост, възражение и оттегляне на съгласие – пишете на ' . e($s['email'] ?? '') . '. Право на жалба до Комисията за защита на личните данни, www.cpdp.bg.</p>'
                . '<p><a href="/politika-za-biskvitki">Политика за бисквитки</a></p>';
            break;

        case 'politika-za-biskvitki':
            if ($id !== '') break;
            $page['title'] = 'Политика за бисквитки' . $suffix;
            $page['description'] = 'Кои бисквитки използва darinero.com, за какво служат, колко дълго се пазят и как да промените избора си.';
            $rows = [
                ['darinero_consent', 'darinero.com', 'Помни избора в банера за бисквитки', '12 месеца', 'Необходима'],
                ['darinero_lead', 'darinero.com', 'Помни попълнената форма за каталог', '180 дни', 'Необходима'],
                ['darinero_utm, darinero_src', 'darinero.com', 'Откъде сте дошли на сайта; изпраща се само със запитване', '30 дни', 'Необходима'],
                ['darinero_admin', 'darinero.com', 'Сесия на административния панел', 'до затваряне на браузъра', 'Необходима'],
                ['_ga, _ga_<ID>', 'Google Analytics', 'Анонимна статистика на посещенията', '2 години', 'Статистика (със съгласие)'],
                ['_fbp, _fbc', 'Meta', 'Измерване на рекламите във Facebook и Instagram', '3 месеца', 'Реклама (със съгласие)'],
                ['_gcl_*', 'Google', 'Измерване на рекламите в Google', '3 месеца', 'Реклама (със съгласие)'],
            ];
            $t = '<table><thead><tr><th>Име</th><th>Доставчик</th><th>За какво служи</th><th>Срок</th><th>Вид</th></tr></thead><tbody>';
            foreach ($rows as $r) $t .= '<tr><td>' . implode('</td><td>', array_map('e', $r)) . '</td></tr>';
            $page['html'] = '<h1>Политика за бисквитки</h1>'
                . '<p>Бисквитките и локалното хранилище на браузъра са малки файлове, които сайтът записва на устройството ви. Необходимите работят винаги; бисквитките за статистика и реклама се зареждат само след вашето съгласие и можете да го оттеглите по всяко време от линка „Бисквитки“ в долната част на сайта.</p>'
                . $t . '</tbody></table>'
                . '<p><a href="/politika-za-poveritelnost">Политика за поверителност</a></p>';
            break;

        case 'contact':
            $page['title'] = 'Запитване и оферта за корпоративни подаръци' . $suffix;
            $page['description'] = 'Свържете се с DARINERO за корпоративни подаръци: ' . ($s['email'] ?? '') . ', ' . ($s['phone'] ?? '') . '. Отговаряме с оферта до 1 работен ден.';
            $page['html'] = '<h1>Запитване за корпоративни подаръци</h1><p>Разкажете ни за вашия проект – ще ви изпратим персонална оферта до 1 работен ден.</p><ul><li>Имейл: <a href="mailto:' . e($s['email'] ?? '') . '">' . e($s['email'] ?? '') . '</a></li><li>Телефон: ' . e($s['phone'] ?? '') . '</li><li>Адрес: ' . e($s['address'] ?? '') . '</li></ul>';
            $page['schema'][] = breadcrumbs([$home, ['Контакт', '/contact']]);
            $page['schema'][] = ['@type' => 'ContactPage', 'url' => SITE_URL . '/contact', 'about' => ['@id' => SITE_URL . '/#organization']];
            break;
    }

    if ($page['html'] === '' && $id === '' && $section !== '') {
        $tp = by_id($c['themePages'] ?? [], $section);
        if ($tp && empty($tp['hidden'])) {
            $page['title'] = ($tp['seoTitle'] ?? '') !== '' ? $tp['seoTitle'] . $suffix : ($tp['name'] ?? '') . $suffix;
            $page['description'] = trim_text((string) ($tp['metaDescription'] ?? $tp['intro'] ?? ''));
            $h = '<h1>' . e($tp['h1'] ?? $tp['name'] ?? '') . '</h1>';
            foreach (preg_split('/\n\s*\n/u', trim((string) ($tp['intro'] ?? ''))) as $para) if (trim($para) !== '') $h .= '<p>' . e(trim($para)) . '</p>';
            if (!empty($tp['deadlineEnabled']) && !empty($tp['deadline'])) $h .= '<p><strong>' . e($tp['deadline']) . '</strong></p>';
            $sets = array_values(array_filter($tp['giftSets'] ?? [], fn($g) => empty($g['hidden']) && !empty($g['name'])));
            if ($sets) {
                $h .= '<h2>Акцентни комплекти</h2><ul>';
                foreach ($sets as $g) $h .= '<li><h3>' . e($g['name']) . '</h3><p>' . e($g['description'] ?? '') . '</p>' . (!empty($g['price']) ? '<p>Цена: ' . e($g['price']) . ' без ДДС</p>' : '') . '</li>';
                $h .= '</ul>';
                if (!empty($sets[0]['image'])) $page['image'] = abs_url($sets[0]['image']);
                $plist = [];
                foreach ($sets as $i => $g) {
                    $offer = (!empty($g['price']) && !preg_match('/(^|\s)от\s/u', mb_strtolower($g['price']))) ? budget_offers((string) $g['price'], SITE_URL . '/' . $section, false) : null;
                    $plist[] = ['@type' => 'ListItem', 'position' => $i + 1, 'item' => array_filter([
                        '@type' => 'Product', 'name' => $g['name'], 'description' => $g['description'] ?? '',
                        'image' => !empty($g['image']) ? abs_url($g['image']) : null, 'brand' => ['@type' => 'Brand', 'name' => 'DARINERO'], 'offers' => $offer,
                    ])];
                }
                $page['schema'][] = ['@type' => 'ItemList', 'name' => ($tp['name'] ?? '') . ' – комплекти', 'itemListElement' => $plist];
            }
            foreach ($tp['sections'] ?? [] as $sec) {
                if (!empty($sec['heading'])) $h .= '<h2>' . e($sec['heading']) . '</h2>';
                foreach (preg_split('/\n\s*\n/u', trim((string) ($sec['text'] ?? ''))) as $para) if (trim($para) !== '') $h .= '<p>' . e(trim($para)) . '</p>';
            }
            $rel = array_values(array_filter(array_map(fn($pid) => by_id($c['products'] ?? [], trim((string) $pid)), $tp['relatedProducts'] ?? [])));
            if ($rel) {
                $h .= '<h2>Подходящи предложения</h2><ul>';
                foreach ($rel as $rp) $h .= '<li><a href="/product/' . e($rp['id']) . '">' . e($rp['title'] ?? '') . '</a>' . (!empty($rp['budget']) ? ' – бюджет ' . e($rp['budget']) : '') . '</li>';
                $h .= '</ul>';
            }
            $relc = array_values(array_filter(array_map(fn($cid) => by_id($c['categories'] ?? [], trim((string) $cid)), $tp['relatedCategories'] ?? [])));
            if ($relc) {
                $h .= '<p>Категории: ';
                $h .= implode(' · ', array_map(fn($rc) => '<a href="' . e(category_path($rc['id'])) . '">' . e($rc['title'] ?? '') . '</a>', $relc)) . '</p>';
            }
            $h .= related_cases_html($tp['relatedCaseStudies'] ?? [], $c);
            $read = array_slice(array_values(array_filter($c['resources'] ?? [], fn($x) => !empty($x['id']) && empty($x['hidden']) && in_array($section, array_map('trim', $x['relatedThemes'] ?? []), true))), 0, 2);
            if ($read) {
                $h .= '<h2>Идеи и съвети</h2><ul>';
                foreach ($read as $x) $h .= '<li><a href="/resursi/' . e($x['id']) . '">' . e($x['title'] ?? '') . '</a></li>';
                $h .= '</ul>';
            }
            $cats = array_values(array_filter($c['catalogs'] ?? [], fn($x) => ($x['status'] ?? '') === 'active' && (($x['occasion'] ?? '') === $section || ($x['link'] ?? '') === $section)));
            if ($cats) {
                $h .= '<h2>Каталози</h2><ul>';
                foreach ($cats as $cat) $h .= '<li>' . e($cat['title'] ?? '') . ' – ' . e($cat['description'] ?? '') . (!empty($cat['priceRange']) ? ' (' . e($cat['priceRange']) . ')' : '') . '</li>';
                $h .= '</ul>';
            }
            $h .= '<h2>Как работим</h2><ol><li>Изберете – готов комплект от каталога или ни кажете бюджета и повода.</li><li>Персонализираме – лого върху картичка, играчка, таг, бандерол или цялата кутия.</li><li>Доставяме – до вашия офис или до всеки получател в страната.</li></ol>';
            $faqs = array_values(array_filter($tp['faqs'] ?? [], fn($f) => !empty($f['question']) && !empty($f['answer'])));
            if ($faqs) {
                $h .= '<h2>Често задавани въпроси</h2>';
                foreach ($faqs as $f) $h .= '<h3>' . e($f['question']) . '</h3><p>' . e($f['answer']) . '</p>';
                if ($fq = faq_schema($faqs)) $page['schema'][] = $fq;
            }
            $page['html'] = $h . '<p><a href="/katalozi">Всички каталози</a> · <a href="/contact">Поискайте оферта</a></p>';
            $page['schema'][] = breadcrumbs([$home, [$tp['name'] ?? $section, '/' . $section]]);
        }
    }

    if ($page['html'] === '') {
        $page['status'] = 404;
        $page['title'] = 'Страницата не е намерена' . $suffix;
        $page['html'] = '<h1>Страницата не е намерена</h1><p><a href="/">Към началната страница</a></p>';
        $page['schema'] = [];
    }
    array_unshift($page['schema'], organization($s));
    $page['html'] = nav_html() . '<main>' . $page['html'] . '</main>' . footer_html($s, $c);
    return $page;
}

function site_urls(array $c): array {
    $urls = ['/', '/kutia-za-ofisa', '/katalozi', '/categories', '/services', '/case-studies', '/concepts', '/about', '/contact', '/politika-za-poveritelnost', '/politika-za-biskvitki', '/resursi'];
    foreach ($c['resources'] ?? [] as $x) if (!empty($x['id']) && empty($x['hidden'])) $urls[] = '/resursi/' . $x['id'];
    foreach ($c['themePages'] ?? [] as $x) if (!empty($x['id']) && empty($x['hidden'])) $urls[] = '/' . $x['id'];
    foreach ($c['categories'] ?? [] as $x) $urls[] = category_path($x['id']);
    foreach ($c['products'] ?? [] as $x) $urls[] = '/product/' . $x['id'];
    foreach ($c['caseStudies'] ?? [] as $x) $urls[] = '/case-study/' . $x['id'];
    return $urls;
}