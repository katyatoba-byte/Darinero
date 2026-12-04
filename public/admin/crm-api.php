<?php
// DARINERO CRM – клиенти, сделки и поръчки. Данните се пазят в DATA_DIR/crm.json.
require __DIR__ . '/_auth.php';
require __DIR__ . '/crm-docs-lib.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') json_response(['ok' => false, 'error' => 'Method not allowed'], 405);
if (!is_logged_in()) json_response(['ok' => false, 'error' => 'Сесията е изтекла. Влезте отново.', 'relogin' => true], 401);
if (!check_csrf($_SERVER['HTTP_X_CSRF'] ?? '')) json_response(['ok' => false, 'error' => 'Невалиден токен. Презаредете страницата.'], 403);

ensure_data_dirs();
define('CRM_FILE', DATA_DIR . '/crm.json');
const CRM_TYPES = ['clients' => 'C', 'deals' => 'D', 'projects' => 'P', 'invoices' => 'F', 'documents' => 'X', 'expenses' => 'E', 'stock' => 'S'];
const CRM_LABELS = ['clients' => 'клиент', 'deals' => 'сделка', 'projects' => 'поръчка', 'invoices' => 'фактура', 'expenses' => 'разход', 'stock' => 'складов артикул'];

$me = current_user();
$PERM = $me['perms'] ?? ['sections' => [], 'finance' => false, 'delete' => false, 'ownOnly' => false, 'site' => false];
$input = json_decode(file_get_contents('php://input') ?: '', true);
if (!is_array($input)) $input = [];

function crm_lock() {
    $fp = fopen(DATA_DIR . '/crm.lock', 'c');
    if ($fp) flock($fp, LOCK_EX);
    return $fp;
}
function crm_unlock($fp): void { if ($fp) { flock($fp, LOCK_UN); fclose($fp); } }

function crm_read(): array {
    $d = read_json_file(CRM_FILE, null);
    if (!is_array($d)) $d = [];
    foreach (array_keys(CRM_TYPES) as $t) if (!isset($d[$t]) || !is_array($d[$t])) $d[$t] = [];
    if (!isset($d['settings']) || !is_array($d['settings'])) $d['settings'] = ['corpTax' => 10, 'divTax' => 5];
    if (!isset($d['log']) || !is_array($d['log'])) $d['log'] = [];
    return $d;
}

function crm_write(array $d): void {
    // Hourly backup of the previous version, keep the last 200.
    if (is_file(CRM_FILE)) {
        $bk = BACKUP_DIR . '/crm-' . date('Ymd-H') . '.json';
        if (!is_file($bk)) {
            copy(CRM_FILE, $bk);
            $all = glob(BACKUP_DIR . '/crm-*.json') ?: [];
            sort($all);
            foreach (array_slice($all, 0, max(0, count($all) - 200)) as $old) @unlink($old);
        }
    }
    $d['log'] = array_slice($d['log'], -600);
    if (!write_json_file(CRM_FILE, $d)) json_response(['ok' => false, 'error' => 'Неуспешен запис на сървъра.'], 500);
}

function crm_title(string $type, array $r): string {
    if ($type === 'documents') return (string) ($r['title'] ?? ($r['file']['name'] ?? ''));
    if ($type === 'invoices') return trim(($r['supplier'] ?? '') . ' – ф-ра ' . ($r['number'] ?? ''));
    return (string) ($type === 'clients' ? ($r['company'] ?? '') : ($r['title'] ?? ''));
}

function crm_log(array &$d, array $me, string $what, string $type, array $r): void {
    $d['log'][] = ['at' => date('c'), 'by' => $me['name'], 'what' => $what, 'type' => $type, 'id' => $r['id'] ?? '', 'title' => crm_title($type, $r)];
}

function crm_next_id(array $list, string $prefix): string {
    $max = 0;
    foreach ($list as $r) if (preg_match('/^' . $prefix . '(\d+)$/', (string) ($r['id'] ?? ''), $m)) $max = max($max, (int) $m[1]);
    return $prefix . str_pad((string) ($max + 1), 3, '0', STR_PAD_LEFT);
}

function public_users(): array {
    global $me;
    $admin = ($me['role'] ?? '') === 'admin';
    return array_map(fn($u) => ['id' => $u['id'], 'name' => $u['name'], 'role' => $u['role'] ?? 'user']
        + ($admin ? ['perms' => user_perms($u), 'limited' => ($u['role'] ?? '') !== 'admin' && isset($u['perms']) && is_array($u['perms'])] : []), users_all());
}

// ---------- права на потребителите ----------
const FIN_DOC_KINDS = ['Изходяща фактура', 'Входяща фактура', 'Банково извлечение', 'Проформа'];
const COMP_STATUSES = ['', 'Предстои', 'Поръчано', 'Получено', 'На склад', 'Проблем'];
function is_admin(): bool { global $me; return ($me['role'] ?? '') === 'admin'; }
function can_view(string $s): bool { global $PERM; return ($PERM['sections'][$s] ?? 'none') !== 'none'; }
function can_edit(string $s): bool { global $PERM; return ($PERM['sections'][$s] ?? 'none') === 'edit'; }
function has_fin(): bool { global $PERM; return !empty($PERM['finance']); }
function own_only(): bool { global $PERM; return !empty($PERM['ownOnly']); }
function is_own(array $r): bool { global $me; return trim((string) ($r['owner'] ?? '')) === $me['name']; }
function deny(string $msg = 'Нямате права за това действие. Обърнете се към администратора.'): void { json_response(['ok' => false, 'error' => $msg], 403); }

function strip_rec(string $type, array $r): array {
    if (has_fin()) return $r;
    if ($type === 'projects') {
        foreach (($r['sales'] ?? []) as $i => $l) if (is_array($l)) unset($r['sales'][$i]['price']);
        foreach (($r['components'] ?? []) as $i => $k) if (is_array($k)) unset($r['components'][$i]['unitCost']);
        $r['payments'] = [];
    } elseif ($type === 'deals') {
        unset($r['value']);
    } elseif ($type === 'stock') {
        unset($r['unitCost']);
    }
    return $r;
}

function crm_for_me(array $d): array {
    if (is_admin()) return $d;
    if (!has_fin()) $d['expenses'] = [];
    if (!(can_view('orders') || can_view('purchases') || can_view('dashboard'))) $d['projects'] = [];
    if (!can_view('deals')) $d['deals'] = [];
    if (!can_view('invoices') || !has_fin()) $d['invoices'] = [];
    if (!can_view('documents')) $d['documents'] = [];
    if (!(can_view('stock') || can_view('orders'))) $d['stock'] = [];
    if (own_only()) {
        $d['projects'] = array_values(array_filter($d['projects'], 'is_own'));
        $d['deals'] = array_values(array_filter($d['deals'], 'is_own'));
        $pids = array_flip(array_column($d['projects'], 'id'));
        $d['documents'] = array_values(array_filter($d['documents'], fn($x) => empty($x['projectId']) || isset($pids[$x['projectId']])));
    }
    if (!has_fin()) {
        $d['documents'] = array_values(array_filter($d['documents'], fn($x) => !in_array($x['kind'] ?? '', FIN_DOC_KINDS, true)));
        $d['log'] = array_values(array_filter($d['log'], fn($l) => ($l['type'] ?? '') !== 'invoices'));
    }
    foreach (['projects', 'deals', 'stock'] as $t) $d[$t] = array_map(fn($r) => strip_rec($t, $r), $d[$t]);
    if (!can_view('clients')) $d['clients'] = array_map(fn($c) => ['id' => $c['id'] ?? '', 'company' => $c['company'] ?? ''], $d['clients']);
    return $d;
}

// A user without finance rights cannot see prices – keep the stored ones when they save.
function restore_money(array $rec, ?array $old): array {
    if ($old) { $rec['sales'] = $old['sales'] ?? []; $rec['payments'] = $old['payments'] ?? []; }
    else { foreach (($rec['sales'] ?? []) as $i => $l) if (is_array($l)) unset($rec['sales'][$i]['price']); $rec['payments'] = []; }
    $oc = is_array($old['components'] ?? null) ? $old['components'] : [];
    $byCid = [];
    foreach ($oc as $k) if (!empty($k['cid'])) $byCid[$k['cid']] = $k;
    foreach (($rec['components'] ?? []) as $i => $k) {
        if (!is_array($k)) continue;
        $o = (!empty($k['cid']) && isset($byCid[$k['cid']])) ? $byCid[$k['cid']] : ((isset($oc[$i]) && ($oc[$i]['name'] ?? '') === ($k['name'] ?? '')) ? $oc[$i] : null);
        if ($o && array_key_exists('unitCost', $o)) $rec['components'][$i]['unitCost'] = $o['unitCost']; else unset($rec['components'][$i]['unitCost']);
    }
    return $rec;
}

function save_guard(string $type, array $rec, ?array $old): array {
    global $me;
    if (is_admin()) return $rec;
    if ($type === 'expenses') { if (!has_fin()) deny('Нямате права за разходите.'); return $rec; }
    $ownMsg = 'Можете да променяте само записите, на които сте отговорник.';
    if ($type === 'projects') {
        if (own_only() && $old && !is_own($old)) deny($ownMsg);
        if (can_edit('orders')) {
            if (own_only()) $rec['owner'] = $old['owner'] ?? $me['name'];
            return has_fin() ? $rec : restore_money($rec, $old);
        }
        if (can_edit('purchases') && $old) {
            // only the status of the components may change
            $oc = $old['components'] ?? [];
            foreach (($rec['components'] ?? []) as $i => $k) {
                if (!is_array($k) || !in_array((string) ($k['status'] ?? ''), COMP_STATUSES, true)) continue;
                foreach ($oc as $j => $o) {
                    $same = (!empty($k['cid']) && ($o['cid'] ?? '') === $k['cid']) || ($j === $i && ($o['name'] ?? '') === ($k['name'] ?? ''));
                    if ($same) { $oc[$j]['status'] = (string) $k['status']; if (empty($o['cid']) && !empty($k['cid'])) $oc[$j]['cid'] = $k['cid']; break; }
                }
            }
            $old['components'] = $oc;
            return $old;
        }
        deny();
    }
    if ($type === 'stock') {
        // поръчките изписват от склада, затова и редакторите на поръчки могат да записват движения
        if (!can_edit('stock') && !can_edit('orders')) deny();
        if (!has_fin()) { if ($old && array_key_exists('unitCost', $old)) $rec['unitCost'] = $old['unitCost']; else unset($rec['unitCost']); }
        return $rec;
    }
    $sec = ['clients' => 'clients', 'deals' => 'deals', 'invoices' => 'invoices', 'documents' => 'documents'][$type];
    if (!can_edit($sec) || ($type === 'invoices' && !has_fin())) deny();
    if ($type === 'deals') {
        if (own_only() && $old && !is_own($old)) deny($ownMsg);
        if (own_only()) $rec['owner'] = $old['owner'] ?? $me['name'];
        if (!has_fin()) { if ($old && array_key_exists('value', $old)) $rec['value'] = $old['value']; else unset($rec['value']); }
    }
    if ($type === 'documents' && !has_fin() && (in_array($rec['kind'] ?? '', FIN_DOC_KINDS, true) || ($old && in_array($old['kind'] ?? '', FIN_DOC_KINDS, true)))) deny('Нямате достъп до финансови документи.');
    return $rec;
}

function clean_perms(array $p): array {
    $s = [];
    foreach (CRM_SECTIONS as $k) { $v = $p['sections'][$k] ?? 'none'; $s[$k] = in_array($v, ['none', 'view', 'edit'], true) ? $v : 'none'; }
    return ['sections' => $s, 'finance' => !empty($p['finance']), 'delete' => !empty($p['delete']), 'ownOnly' => !empty($p['ownOnly']), 'site' => !empty($p['site'])];
}

$action = $_GET['action'] ?? '';
switch ($action) {
    case 'load':
        json_response(['ok' => true, 'data' => crm_for_me(crm_read()), 'me' => $me, 'users' => public_users(),
            'inquiries' => (is_admin() || can_view('deals')) ? read_json_file(DATA_DIR . '/inquiries.json', []) : []]);

    case 'save':
        $type = (string) ($input['type'] ?? '');
        $rec = $input['record'] ?? null;
        if (!isset(CRM_TYPES[$type]) || !is_array($rec)) json_response(['ok' => false, 'error' => 'Невалидни данни.'], 400);
        if (strlen(json_encode($rec)) > 300000) json_response(['ok' => false, 'error' => 'Записът е твърде голям.'], 400);
        $fp = crm_lock();
        $d = crm_read();
        $id = (string) ($rec['id'] ?? '');
        $idx = null;
        foreach ($d[$type] as $i => $r) if (($r['id'] ?? '') === $id && $id !== '') { $idx = $i; break; }
        $base = $input['baseUpdatedAt'] ?? null;
        if ($idx !== null && $base !== null && (int) ($d[$type][$idx]['updatedAt'] ?? 0) !== (int) $base) {
            crm_unlock($fp);
            json_response(['ok' => false, 'conflict' => true, 'record' => strip_rec($type, $d[$type][$idx]),
                'error' => 'Записът междувременно е променен от ' . ($d[$type][$idx]['updatedBy'] ?? 'друг потребител') . '. Заредих последната версия – въведете промените си отново.'], 409);
        }
        $rec = save_guard($type, $rec, $idx !== null ? $d[$type][$idx] : null);
        $now = (int) round(microtime(true) * 1000);
        if ($idx === null) {
            if ($id === '' || !preg_match('/^[A-Za-z0-9_-]{1,40}$/', $id)) $rec['id'] = crm_next_id($d[$type], CRM_TYPES[$type]);
            $rec['createdAt'] = $now;
            $rec['createdBy'] = $me['name'];
        }
        $rec['updatedAt'] = $now;
        $rec['updatedBy'] = $me['name'];
        if ($idx === null) $d[$type][] = $rec; else $d[$type][$idx] = $rec;
        crm_log($d, $me, $idx === null ? 'създаде' : 'промени', $type, $rec);
        crm_write($d);
        crm_unlock($fp);
        json_response(['ok' => true, 'record' => strip_rec($type, $rec)]);

    case 'delete':
        $type = (string) ($input['type'] ?? '');
        $id = (string) ($input['id'] ?? '');
        if (!isset(CRM_TYPES[$type])) json_response(['ok' => false, 'error' => 'Невалидни данни.'], 400);
        $fp = crm_lock();
        $d = crm_read();
        foreach ($d[$type] as $i => $r) {
            if (($r['id'] ?? '') !== $id) continue;
            if (!is_admin()) {
                $sec = ['clients' => 'clients', 'deals' => 'deals', 'projects' => 'orders', 'invoices' => 'invoices', 'documents' => 'documents', 'expenses' => 'dashboard', 'stock' => 'stock'][$type];
                if (empty($PERM['delete']) || !can_edit($sec)) { crm_unlock($fp); deny('Нямате право да изтривате.'); }
                if (own_only() && in_array($type, ['projects', 'deals'], true) && !is_own($r)) { crm_unlock($fp); deny('Можете да изтривате само своите записи.'); }
                if ($type === 'documents' && !has_fin() && in_array($r['kind'] ?? '', FIN_DOC_KINDS, true)) { crm_unlock($fp); deny(); }
            }
            array_splice($d[$type], $i, 1);
            if ($type === 'documents' && crm_doc_valid_name((string) ($r['file']['stored'] ?? ''))) @unlink(CRM_DOC_DIR . '/' . $r['file']['stored']);
            crm_log($d, $me, 'изтри', $type, $r);
            crm_write($d);
            crm_unlock($fp);
            json_response(['ok' => true]);
        }
        crm_unlock($fp);
        json_response(['ok' => false, 'error' => 'Записът не е намерен.'], 404);

    case 'settings':
        if (!is_admin()) deny('Само администраторът променя настройките.');
        $fp = crm_lock();
        $d = crm_read();
        foreach (['corpTax', 'divTax'] as $k) {
            if (isset($input[$k]) && is_numeric($input[$k])) $d['settings'][$k] = max(0, min(100, (float) $input[$k]));
        }
        crm_write($d);
        crm_unlock($fp);
        json_response(['ok' => true, 'settings' => $d['settings']]);

    case 'import':
        if (($me['role'] ?? '') !== 'admin') json_response(['ok' => false, 'error' => 'Само за администратор.'], 403);
        $data = $input['data'] ?? null;
        if (!is_array($data)) json_response(['ok' => false, 'error' => 'Невалидни данни.'], 400);
        $fp = crm_lock();
        $d = crm_read();
        if (empty($input['force']) && (count($d['clients']) + count($d['deals']) + count($d['projects'])) > 0) {
            crm_unlock($fp);
            json_response(['ok' => false, 'error' => 'Вече има данни – вносът е спрян.'], 400);
        }
        foreach (array_keys(CRM_TYPES) as $t) $d[$t] = is_array($data[$t] ?? null) ? array_values($data[$t]) : [];
        if (is_array($data['settings'] ?? null)) $d['settings'] = $data['settings'];
        $d['log'][] = ['at' => date('c'), 'by' => $me['name'], 'what' => 'пренесе данните от Operations Center и HubSpot', 'type' => '', 'id' => '', 'title' => ''];
        crm_write($d);
        crm_unlock($fp);
        json_response(['ok' => true]);

    case 'upload-doc':
        if (!is_admin() && !can_edit('documents')) deny('Нямате право да качвате документи.');
        $r = crm_doc_store($_FILES['file'] ?? null);
        if (!$r['ok']) json_response($r, 400);
        json_response($r);

    case 'users':
        json_response(['ok' => true, 'users' => public_users()]);

    case 'user-save':
        if (($me['role'] ?? '') !== 'admin') json_response(['ok' => false, 'error' => 'Само администраторът управлява потребителите.'], 403);
        $uid = strtolower(trim((string) ($input['id'] ?? '')));
        $name = clean_text($input['name'] ?? '', 60);
        $pass = (string) ($input['password'] ?? '');
        $role = isset($input['role']) ? ($input['role'] === 'admin' ? 'admin' : 'user') : null;
        $access = $input['access'] ?? null; // 'full' = пълен достъп; масив = ограничени права
        if (!preg_match('/^[a-z0-9_-]{2,30}$/', $uid)) json_response(['ok' => false, 'error' => 'Потребителското име: само малки латински букви и цифри (напр. militsa).'], 400);
        $all = users_all();
        $found = false;
        foreach ($all as &$u) {
            if ($u['id'] !== $uid) continue;
            $found = true;
            if ($name !== '') $u['name'] = $name;
            if ($role !== null && $uid !== $me['id']) $u['role'] = $role;
            if ($access === 'full') unset($u['perms']);
            elseif (is_array($access)) $u['perms'] = clean_perms($access);
            if ($pass !== '') {
                if ($err = valid_new_password($pass)) json_response(['ok' => false, 'error' => $err], 400);
                $u['hash'] = password_hash($pass, PASSWORD_DEFAULT);
            }
        }
        unset($u);
        if (!$found) {
            if ($name === '') json_response(['ok' => false, 'error' => 'Въведете име.'], 400);
            if ($err = valid_new_password($pass)) json_response(['ok' => false, 'error' => $err], 400);
            $nu = ['id' => $uid, 'name' => $name, 'role' => $role ?? 'user', 'hash' => password_hash($pass, PASSWORD_DEFAULT), 'created' => date('c')];
            if (is_array($access)) $nu['perms'] = clean_perms($access);
            elseif ($access !== 'full') $nu['perms'] = clean_perms(['sections' => ['orders' => 'view', 'purchases' => 'view', 'documents' => 'view']]);
            $all[] = $nu;
        }
        if (!users_save($all)) json_response(['ok' => false, 'error' => 'Неуспешен запис.'], 500);
        json_response(['ok' => true, 'users' => public_users()]);

    case 'user-delete':
        if (($me['role'] ?? '') !== 'admin') json_response(['ok' => false, 'error' => 'Само за администратор.'], 403);
        $uid = (string) ($input['id'] ?? '');
        if ($uid === $me['id']) json_response(['ok' => false, 'error' => 'Не можете да изтриете собствения си акаунт.'], 400);
        $all = array_values(array_filter(users_all(), fn($u) => $u['id'] !== $uid));
        users_save($all);
        json_response(['ok' => true, 'users' => public_users()]);

    default:
        json_response(['ok' => false, 'error' => 'Unknown action'], 400);
}