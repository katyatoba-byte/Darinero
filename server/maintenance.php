<?php
// DARINERO – server maintenance, run by cron (cPanel → Cron Jobs):
//   */15 * * * *  php ~/darinero-tools/maintenance.php check   – is the site up? (e-mails on failure and on recovery)
//   17 3 * * *    php ~/darinero-tools/maintenance.php daily   – backup, privacy clean-up, error digest
// Lives outside public_html, so it can never be opened from the web.

declare(strict_types=1);
if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }

require dirname(__DIR__) . '/public_html/api/_lib.php';

const SITE = 'https://darinero.com';
define('BACKUP_ROOT', dirname(__DIR__) . '/darinero-backups');
define('STATE_FILE', DATA_DIR . '/monitor-state.json');

function office_email(): string {
    $to = load_content()['settings']['inquiryEmail'] ?? '';
    return filter_var($to, FILTER_VALIDATE_EMAIL) ? $to : 'office@darinero.com';
}

function http_check(string $url, string $mustContain = ''): string {
    $ch = curl_init($url);
    curl_setopt_array($ch, [CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 20, CURLOPT_FOLLOWLOCATION => false,
        CURLOPT_USERAGENT => 'DARINERO-monitor/1.0', CURLOPT_SSL_VERIFYPEER => true]);
    $body = curl_exec($ch);
    $code = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
    $err = curl_error($ch);
    curl_close($ch);
    if ($body === false) return $url . ' – няма връзка (' . $err . ')';
    if ($code !== 200) return $url . ' – HTTP ' . $code;
    if ($mustContain !== '' && strpos((string) $body, $mustContain) === false) return $url . ' – страницата е непълна (липсва „' . $mustContain . '“)';
    return '';
}

function ssl_days_left(string $host): ?int {
    $ctx = stream_context_create(['ssl' => ['capture_peer_cert' => true, 'SNI_enabled' => true, 'peer_name' => $host]]);
    $c = @stream_socket_client('ssl://' . $host . ':443', $errno, $errstr, 15, STREAM_CLIENT_CONNECT, $ctx);
    if (!$c) return null;
    $cert = openssl_x509_parse(stream_context_get_params($c)['options']['ssl']['peer_certificate'] ?? '');
    fclose($c);
    return $cert ? (int) floor(($cert['validTo_time_t'] - time()) / 86400) : null;
}

function check(): void {
    $problems = array_values(array_filter([
        http_check(SITE . '/', 'id="root"'),
        http_check(SITE . '/contact', '<h1>'),
        http_check(SITE . '/sitemap.xml', '<urlset'),
    ]));
    if (!is_writable(DATA_DIR)) $problems[] = 'Папката с данни не може да се записва (запитванията няма да се пазят).';
    $free = @disk_free_space(DATA_DIR);
    if ($free !== false && $free < 200 * 1024 * 1024) $problems[] = 'Остават под 200 MB свободно място на хостинга.';

    $state = read_json_file(STATE_FILE, ['fails' => 0, 'alerted' => false]);
    if ($problems) {
        $state['fails'] = ($state['fails'] ?? 0) + 1;
        // Two failed checks in a row (≈15 min) before alerting, so a single hiccup does not send mail.
        if ($state['fails'] >= 2 && empty($state['alerted'])) {
            send_plain_mail(office_email(), '⚠ darinero.com не работи нормално',
                "Автоматичната проверка откри проблем (" . date('d.m.Y H:i') . "):\n\n- " . implode("\n- ", $problems)
                . "\n\nЩе получите нов имейл, когато сайтът се възстанови.");
            $state['alerted'] = true;
            $state['since'] = date('c');
        }
    } else {
        if (!empty($state['alerted'])) {
            send_plain_mail(office_email(), '✓ darinero.com отново работи',
                'Сайтът работи нормално от ' . date('d.m.Y H:i') . '. Проблемът започна на ' . date('d.m.Y H:i', strtotime($state['since'] ?? 'now')) . '.');
        }
        $state = ['fails' => 0, 'alerted' => false];
    }
    $state['last'] = date('c');
    write_json_file(STATE_FILE, $state);
    echo $problems ? implode("\n", $problems) . "\n" : "OK\n";
}

// Daily copy of all site data (content, inquiries, CRM, uploads). Keeps 14 daily and 8 weekly copies.
function backup(): string {
    if (!is_dir(BACKUP_ROOT)) mkdir(BACKUP_ROOT, 0700, true);
    @file_put_contents(BACKUP_ROOT . '/.htaccess', "Require all denied\n");
    $base = 'darinero-data-' . date('Y-m-d') . (date('N') === '7' ? '-weekly' : '');
    $target = BACKUP_ROOT . '/' . $base . '.tar.gz';
    $tar = BACKUP_ROOT . '/' . $base . '.tar';
    @unlink($target); @unlink($tar);
    try {
        // exec() is disabled on the hosting, so the archive is built in PHP (PharData).
        $p = new PharData($tar);
        $p->buildFromDirectory(DATA_DIR, '#^(?!' . preg_quote(DATA_DIR . '/backups/', '#') . ')(?!.*\.tmp-).*$#');
        $p->compress(Phar::GZ);
        unset($p);
        @unlink($tar);
    } catch (Throwable $e) {
        @unlink($tar);
        return 'Резервното копие не можа да се създаде: ' . $e->getMessage();
    }
    if (!is_file($target) || filesize($target) < 1000) return 'Резервното копие не можа да се създаде (празен архив).';
    chmod($target, 0600);
    $daily = glob(BACKUP_ROOT . '/darinero-data-????-??-??.tar.gz') ?: [];
    $weekly = glob(BACKUP_ROOT . '/darinero-data-????-??-??-weekly.tar.gz') ?: [];
    sort($daily); sort($weekly);
    foreach (array_slice($daily, 0, max(0, count($daily) - 14)) as $f) @unlink($f);
    foreach (array_slice($weekly, 0, max(0, count($weekly) - 8)) as $f) @unlink($f);
    // Content versions saved by the admin: keep the last 200.
    $versions = glob(BACKUP_DIR . '/*.json') ?: [];
    sort($versions);
    foreach (array_slice($versions, 0, max(0, count($versions) - 200)) as $f) @unlink($f);
    return '';
}

// Privacy: IP addresses stored with forms are removed after 12 months (as the privacy policy says).
function anonymize_ips(): int {
    $cut = time() - 365 * 86400;
    $n = 0;
    foreach (['inquiries.json', 'downloads.json'] as $f) {
        $path = DATA_DIR . '/' . $f;
        $list = read_json_file($path);
        if (!is_array($list)) continue;
        $changed = false;
        foreach ($list as &$r) {
            if (!empty($r['ip']) && strtotime((string) ($r['date'] ?? 'now')) < $cut) { unset($r['ip']); $changed = true; $n++; }
        }
        unset($r);
        if ($changed) write_json_file($path, $list);
    }
    foreach (glob(DATA_DIR . '/ratelimit-*.json') ?: [] as $f) if (filemtime($f) < time() - 86400) @unlink($f);
    return $n;
}

function new_lines(string $file, string $key, array &$state, int $max = 30): array {
    if (!is_file($file)) return [];
    $size = filesize($file);
    $pos = (int) ($state[$key] ?? 0);
    if ($pos > $size) $pos = 0; // log was rotated
    $state[$key] = $size;
    if ($size === $pos) return [];
    $fh = fopen($file, 'r');
    fseek($fh, $pos);
    $lines = array_filter(array_map('trim', explode("\n", (string) stream_get_contents($fh))));
    fclose($fh);
    return array_slice(array_values($lines), -$max);
}

function daily(): void {
    $issues = [];
    if ($e = backup()) $issues[] = $e;
    $anon = anonymize_ips();
    $days = ssl_days_left('darinero.com');
    if ($days === null) $issues[] = 'SSL сертификатът не можа да бъде проверен.';
    elseif ($days < 14) $issues[] = 'SSL сертификатът изтича след ' . $days . ' дни (обикновено се подновява автоматично от хостинга – ако не стане, пишете на Jump.bg).';

    $state = read_json_file(DATA_DIR . '/maintenance-state.json', []);
    $php = [];
    foreach ([dirname(__DIR__) . '/public_html/error_log', dirname(__DIR__) . '/public_html/api/error_log', dirname(__DIR__) . '/public_html/admin/error_log'] as $i => $f) {
        $php = array_merge($php, new_lines($f, 'php' . $i, $state));
    }
    $js = new_lines(DATA_DIR . '/js-errors.log', 'js', $state, 20);
    write_json_file(DATA_DIR . '/maintenance-state.json', $state + ['last' => date('c')]);

    if ($php) $issues[] = "Грешки в PHP (последните " . count($php) . "):\n  " . implode("\n  ", $php);
    if ($js) $issues[] = "Грешки в браузърите на посетители (последните " . count($js) . "):\n  " . implode("\n  ", $js);

    if ($issues) {
        send_plain_mail(office_email(), 'darinero.com – дневна проверка: има нещо за внимание',
            implode("\n\n", $issues) . "\n\n(Резервно копие: " . (backup_ok($issues) ? 'направено' : 'НЕУСПЕШНО') . "; SSL: " . ($days ?? '?') . " дни; анонимизирани IP адреси: $anon)");
    }
    echo 'backup ' . (backup_ok($issues) ? 'ok' : 'FAILED') . "; ssl $days days; ip anonymized $anon; php " . count($php) . "; js " . count($js) . "\n";
}

function backup_ok(array $issues): bool {
    foreach ($issues as $i) if (strpos($i, 'Резервното') === 0) return false;
    return true;
}

$mode = $argv[1] ?? '';
if ($mode === 'check') check();
elseif ($mode === 'daily') daily();
else { fwrite(STDERR, "usage: php maintenance.php check|daily\n"); exit(1); }
