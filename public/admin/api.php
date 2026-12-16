<?php
require __DIR__ . '/_auth.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    json_response(['ok' => false, 'error' => 'Method not allowed'], 405);
}
if (!is_logged_in()) {
    json_response(['ok' => false, 'error' => 'Сесията е изтекла. Влезте отново.', 'relogin' => true], 401);
}
if (!check_csrf($_SERVER['HTTP_X_CSRF'] ?? '')) {
    json_response(['ok' => false, 'error' => 'Невалиден токен. Презаредете страницата.'], 403);
}

ensure_data_dirs();
$action = $_GET['action'] ?? '';
if (!user_can_site() && !in_array($action, ['password', 'inquiry-handled'], true)) {
    json_response(['ok' => false, 'error' => 'Нямате достъп до съдържанието на сайта.'], 403);
}

// Fingerprint of the saved content: lets "save" notice that somebody else saved in the meantime.
function content_rev(): string {
    clearstatcache();
    return is_file(DATA_DIR . '/content.json') ? (string) md5_file(DATA_DIR . '/content.json') : 'default';
}

switch ($action) {
    case 'load':
        json_response(['ok' => true, 'rev' => content_rev(), 'content' => load_content(), 'customized' => is_file(DATA_DIR . '/content.json')]);

    case 'save':
        $input = json_decode(file_get_contents('php://input') ?: '', true);
        $content = $input['content'] ?? null;
        $required = ['settings', 'categories', 'products', 'concepts', 'services', 'processSteps', 'caseStudies'];
        if (!is_array($content)) json_response(['ok' => false, 'error' => 'Невалидно съдържание.'], 400);
        foreach ($required as $key) {
            if (!array_key_exists($key, $content)) json_response(['ok' => false, 'error' => "Липсва раздел: $key"], 400);
        }
        // One save at a time; refuse to overwrite content that changed after it was loaded.
        $lock = fopen(DATA_DIR . '/content.lock', 'c');
        if ($lock) flock($lock, LOCK_EX);
        $rev = (string) ($input['rev'] ?? '');
        if ($rev === '') json_response(['ok' => false, 'error' => 'Промените НЕ са записани: този прозорец е отворен със стара версия на админа. Копирайте новия си текст, презаредете (F5) и запишете отново. (API: изпратете „rev“ от load.)'], 409);
        if ($rev !== content_rev()) json_response(['ok' => false, 'conflict' => true, 'rev' => content_rev(), 'content' => load_content(), 'error' => 'Междувременно някой друг е записал промени.'], 409);
        // Keep a backup of the previous version.
        $current = DATA_DIR . '/content.json';
        if (is_file($current)) {
            copy($current, BACKUP_DIR . '/content-' . date('Ymd-His') . '.json');
            $backups = glob(BACKUP_DIR . '/content-*.json') ?: [];
            sort($backups);
            foreach (array_slice($backups, 0, max(0, count($backups) - 40)) as $old) @unlink($old);
        }
        if (!write_json_file($current, $content)) json_response(['ok' => false, 'error' => 'Неуспешен запис на сървъра.'], 500);
        json_response(['ok' => true, 'savedAt' => date('H:i:s'), 'rev' => content_rev()]);

    case 'upload':
        $f = $_FILES['file'] ?? null;
        if (!$f || $f['error'] !== UPLOAD_ERR_OK) json_response(['ok' => false, 'error' => 'Файлът не беше качен.'], 400);
        if ($f['size'] > 10 * 1024 * 1024) json_response(['ok' => false, 'error' => 'Файлът е над 10 MB.'], 400);
        $info = @getimagesize($f['tmp_name']);
        $map = [IMAGETYPE_JPEG => 'jpg', IMAGETYPE_PNG => 'png', IMAGETYPE_WEBP => 'webp', IMAGETYPE_GIF => 'gif'];
        if (!$info || !isset($map[$info[2]])) json_response(['ok' => false, 'error' => 'Позволени са само JPG, PNG, WEBP и GIF.'], 400);
        $ext = $map[$info[2]];
        $name = bin2hex(random_bytes(12)) . '.' . $ext;
        $dest = UPLOAD_DIR . '/' . $name;
        $resized = false;
        // Shrink very large photos to keep the site fast (needs GD).
        if (in_array($ext, ['jpg', 'png', 'webp'], true) && $info[0] > 2000 && function_exists('imagecreatetruecolor')) {
            $src = $ext === 'jpg' ? @imagecreatefromjpeg($f['tmp_name']) : ($ext === 'png' ? @imagecreatefrompng($f['tmp_name']) : @imagecreatefromwebp($f['tmp_name']));
            if ($src) {
                $w = 2000; $h = (int) round($info[1] * 2000 / $info[0]);
                $dst = imagecreatetruecolor($w, $h);
                if ($ext !== 'jpg') { imagealphablending($dst, false); imagesavealpha($dst, true); }
                imagecopyresampled($dst, $src, 0, 0, 0, 0, $w, $h, $info[0], $info[1]);
                $resized = $ext === 'jpg' ? imagejpeg($dst, $dest, 85) : ($ext === 'png' ? imagepng($dst, $dest, 8) : imagewebp($dst, $dest, 85));
            }
        }
        if (!$resized && !move_uploaded_file($f['tmp_name'], $dest)) json_response(['ok' => false, 'error' => 'Неуспешен запис на файла.'], 500);
        @chmod($dest, 0640);
        json_response(['ok' => true, 'url' => '/api/img.php?f=' . $name]);

    case 'upload-pdf':
        $f = $_FILES['file'] ?? null;
        if (!$f || $f['error'] !== UPLOAD_ERR_OK) json_response(['ok' => false, 'error' => 'Файлът не беше качен (възможно е да е над лимита на сървъра).'], 400);
        if ($f['size'] > 25 * 1024 * 1024) json_response(['ok' => false, 'error' => 'Файлът е над 25 MB.'], 400);
        $head = (string) file_get_contents($f['tmp_name'], false, null, 0, 5);
        if ($head !== '%PDF-') json_response(['ok' => false, 'error' => 'Позволени са само PDF файлове.'], 400);
        $base = preg_replace('/[^a-z0-9]+/', '-', strtolower(pathinfo((string) $f['name'], PATHINFO_FILENAME))) ?: 'katalog';
        $base = trim(substr($base, 0, 60), '-') ?: 'katalog';
        $name = $base . '-' . bin2hex(random_bytes(4)) . '.pdf';
        if (!move_uploaded_file($f['tmp_name'], UPLOAD_DIR . '/' . $name)) json_response(['ok' => false, 'error' => 'Неуспешен запис на файла.'], 500);
        @chmod(UPLOAD_DIR . '/' . $name, 0640);
        json_response(['ok' => true, 'url' => '/api/file.php?f=' . $name]);

    case 'downloads':
        json_response(['ok' => true, 'downloads' => read_json_file(DATA_DIR . '/downloads.json', [])]);

    case 'download-retry':
        $input = json_decode(file_get_contents('php://input') ?: '', true);
        $id = (string) ($input['id'] ?? '');
        $file = DATA_DIR . '/downloads.json';
        $list = read_json_file($file, []);
        $result = 'skipped';
        foreach ($list as &$d) {
            if (($d['id'] ?? '') !== $id) continue;
            if (empty($d['consent'])) json_response(['ok' => false, 'error' => 'Без съгласие контактът не се изпраща в Mailchimp.'], 400);
            $result = mailchimp_sync((string) $d['email'], (string) ($d['name'] ?? ''), (string) ($d['company'] ?? ''), $d['tags'] ?? [], true);
            $d['mailchimp'] = $result;
        }
        unset($d);
        write_json_file($file, $list);
        if ($result !== 'sent') json_response(['ok' => false, 'error' => $result === 'skipped' ? 'Mailchimp не е настроен.' : 'Mailchimp върна грешка.'], 400);
        json_response(['ok' => true]);

    case 'mailchimp-get':
        $cfg = read_json_file(DATA_DIR . '/mailchimp.json', []);
        $key = (string) ($cfg['apiKey'] ?? '');
        json_response(['ok' => true, 'listId' => (string) ($cfg['listId'] ?? ''), 'hasKey' => $key !== '', 'keyHint' => $key !== '' ? '…' . substr($key, -8) : '']);

    case 'mailchimp-save':
        $input = json_decode(file_get_contents('php://input') ?: '', true);
        $cfg = read_json_file(DATA_DIR . '/mailchimp.json', []);
        $key = trim((string) ($input['apiKey'] ?? ''));
        if ($key !== '') {
            if (!preg_match('/^[a-f0-9]{20,40}-[a-z]+[0-9]+$/', $key)) json_response(['ok' => false, 'error' => 'Ключът изглежда невалиден (трябва да завършва на нещо като -us21).'], 400);
            $cfg['apiKey'] = $key;
        }
        $cfg['listId'] = preg_replace('/[^a-z0-9]/i', '', (string) ($input['listId'] ?? ''));
        write_json_file(DATA_DIR . '/mailchimp.json', $cfg);
        json_response(['ok' => true]);

    case 'hubspot-get':
        $cfg = read_json_file(DATA_DIR . '/hubspot.json', []);
        $t = (string) ($cfg['token'] ?? '');
        json_response(['ok' => true, 'hasToken' => $t !== '', 'hint' => $t !== '' ? '…' . substr($t, -4) : '', 'mode' => in_array($cfg['mode'] ?? '', ['all', 'deals'], true) ? $cfg['mode'] : 'all']);

    case 'hubspot-save':
        $input = json_decode(file_get_contents('php://input') ?: '', true);
        $cfg = read_json_file(DATA_DIR . '/hubspot.json', []);
        $t = trim((string) ($input['token'] ?? ''));
        if ($t !== '') {
            if (!preg_match('/^pat-[a-z0-9]+-[a-f0-9-]{20,}$/i', $t)) json_response(['ok' => false, 'error' => 'Ключът изглежда невалиден (трябва да започва с pat-).'], 400);
            $cfg['token'] = $t;
        }
        $cfg['mode'] = ($input['mode'] ?? '') === 'deals' ? 'deals' : 'all';
        write_json_file(DATA_DIR . '/hubspot.json', $cfg);
        json_response(['ok' => true]);

    case 'hubspot-test':
        $cfg = hubspot_config();
        if (!$cfg) json_response(['ok' => false, 'error' => 'Въведете ключа на HubSpot.'], 400);
        $r = hubspot_request($cfg, 'GET', '/crm/v3/pipelines/deals/default');
        if ($r['code'] !== 200) json_response(['ok' => false, 'error' => 'HubSpot: ' . ($r['data']['message'] ?? ('грешка ' . $r['code']))], 400);
        json_response(['ok' => true, 'pipeline' => $r['data']['label'] ?? '', 'stages' => count($r['data']['stages'] ?? [])]);

    case 'analytics-get':
        $cfg = read_json_file(DATA_DIR . '/analytics.json', []);
        $s = (string) ($cfg['ga4ApiSecret'] ?? '');
        json_response(['ok' => true, 'hasSecret' => $s !== '', 'hint' => $s !== '' ? '…' . substr($s, -4) : '']);

    case 'analytics-save':
        $input = json_decode(file_get_contents('php://input') ?: '', true);
        $s = trim((string) ($input['ga4ApiSecret'] ?? ''));
        if ($s !== '' && !preg_match('/^[A-Za-z0-9_-]{10,60}$/', $s)) json_response(['ok' => false, 'error' => 'Ключът изглежда невалиден.'], 400);
        write_json_file(DATA_DIR . '/analytics.json', ['ga4ApiSecret' => $s]);
        json_response(['ok' => true]);

    case 'mailchimp-test':
        $cfg = mailchimp_config();
        if (!$cfg) json_response(['ok' => false, 'error' => 'Въведете API ключ и ID на аудиторията.'], 400);
        $r = mailchimp_request($cfg, 'GET', '/lists/' . rawurlencode((string) $cfg['listId']) . '?fields=name,stats.member_count');
        if ($r['code'] !== 200) json_response(['ok' => false, 'error' => 'Mailchimp: ' . ($r['data']['detail'] ?? ('грешка ' . $r['code']))], 400);
        json_response(['ok' => true, 'name' => $r['data']['name'] ?? '', 'members' => $r['data']['stats']['member_count'] ?? 0]);

    case 'inquiry-status':
        $input = json_decode(file_get_contents('php://input') ?: '', true);
        $id = (string) ($input['id'] ?? '');
        $allowed = ['Ново', 'Изпратена оферта', 'Поръчка', 'Отказ', 'Спам'];
        $file = DATA_DIR . '/inquiries.json';
        $list = read_json_file($file, []);
        foreach ($list as &$item) {
            if (($item['id'] ?? '') !== $id) continue;
            if (isset($input['status']) && in_array($input['status'], $allowed, true)) {
                $item['status'] = $input['status'];
                $item['handled'] = $input['status'] !== 'Ново';
            }
            if (array_key_exists('note', $input)) $item['note'] = clean_text($input['note'], 2000);
            if (array_key_exists('value', $input)) $item['value'] = clean_text($input['value'], 20);
            // Report CRM milestones to GA4 once per inquiry (only when the visitor had agreed to analytics).
            $value = (float) str_replace([',', ' '], ['.', ''], (string) ($item['value'] ?? ''));
            $gaParams = array_filter(['currency' => 'EUR', 'value' => $value > 0 ? $value : null, 'lead_source' => $item['source'] ?? '']);
            if (in_array($item['status'] ?? '', ['Изпратена оферта', 'Поръчка'], true) && empty($item['ga_qualify'])) {
                $item['ga_qualify'] = ga4_send((string) ($item['ga_client_id'] ?? ''), 'qualify_lead', $gaParams);
            }
            if (($item['status'] ?? '') === 'Поръчка' && $value > 0 && empty($item['ga_close'])) {
                $item['ga_close'] = ga4_send((string) ($item['ga_client_id'] ?? ''), 'close_convert_lead', $gaParams);
            }
            // HubSpot: create or move the deal to the matching stage.
            if (isset($input['status']) || array_key_exists('value', $input)) {
                $hs = hubspot_sync_inquiry($item, true);
                if ($hs) { $item = $hs + $item; $hsResult = $hs['hs_status'] ?? ''; }
            }
        }
        unset($item);
        write_json_file($file, $list);
        json_response(['ok' => true, 'hubspot' => $hsResult ?? '']);

    case 'inquiries':
        json_response(['ok' => true, 'inquiries' => read_json_file(DATA_DIR . '/inquiries.json', [])]);

    case 'inquiry-handled':
        $input = json_decode(file_get_contents('php://input') ?: '', true);
        $id = (string) ($input['id'] ?? '');
        $file = DATA_DIR . '/inquiries.json';
        $list = read_json_file($file, []);
        foreach ($list as &$item) {
            if (($item['id'] ?? '') === $id) $item['handled'] = !empty($input['handled']);
        }
        unset($item);
        write_json_file($file, $list);
        json_response(['ok' => true]);

    case 'backups':
        $files = glob(BACKUP_DIR . '/content-*.json') ?: [];
        rsort($files);
        json_response(['ok' => true, 'backups' => array_map('basename', array_slice($files, 0, 40))]);

    case 'restore':
        $input = json_decode(file_get_contents('php://input') ?: '', true);
        $name = (string) ($input['name'] ?? '');
        if (!preg_match('/^content-\d{8}-\d{6}\.json$/', $name) || !is_file(BACKUP_DIR . '/' . $name)) {
            json_response(['ok' => false, 'error' => 'Няма такава версия.'], 404);
        }
        $data = read_json_file(BACKUP_DIR . '/' . $name);
        if (!is_array($data)) json_response(['ok' => false, 'error' => 'Повреден файл.'], 500);
        json_response(['ok' => true, 'content' => $data]);

    case 'password':
        $input = json_decode(file_get_contents('php://input') ?: '', true);
        $me = current_user();
        $all = users_all();
        $idx = null;
        foreach ($all as $i => $u) if (($u['id'] ?? '') === $me['id']) $idx = $i;
        if ($idx === null || !password_verify((string) ($input['current'] ?? ''), $all[$idx]['hash'])) {
            json_response(['ok' => false, 'error' => 'Текущата парола е грешна.'], 400);
        }
        $new = (string) ($input['new'] ?? '');
        if ($err = valid_new_password($new)) json_response(['ok' => false, 'error' => $err], 400);
        $all[$idx]['hash'] = password_hash($new, PASSWORD_DEFAULT);
        users_save($all);
        if ($me['id'] === 'katya') write_json_file(ADMIN_FILE, ['hash' => $all[$idx]['hash'], 'updated' => date('c')]);
        json_response(['ok' => true]);


    default:
        json_response(['ok' => false, 'error' => 'Unknown action'], 400);
}