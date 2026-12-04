<?php
require __DIR__ . '/../api/_lib.php';

define('ADMIN_FILE', DATA_DIR . '/admin.json');
define('SETUP_CODE_FILE', DATA_DIR . '/setup-code.txt');

session_name('darinero_admin');
session_set_cookie_params([
    'lifetime' => 0,
    'path'     => '/admin/',
    'secure'   => !empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off',
    'httponly' => true,
    'samesite' => 'Strict',
]);
session_start();

header('X-Frame-Options: DENY');
header('X-Content-Type-Options: nosniff');
header('Referrer-Policy: same-origin');
header('Cache-Control: no-store');
header('X-Robots-Tag: noindex, nofollow');

const SESSION_TTL = 8 * 3600;

function admin_config(): ?array {
    $cfg = read_json_file(ADMIN_FILE);
    return is_array($cfg) && !empty($cfg['hash']) ? $cfg : null;
}

function is_logged_in(): bool {
    if (empty($_SESSION['admin']) || empty($_SESSION['at'])) return false;
    if (time() - $_SESSION['at'] > SESSION_TTL) {
        $_SESSION = [];
        return false;
    }
    $_SESSION['at'] = time();
    return true;
}

function csrf_token(): string {
    if (empty($_SESSION['csrf'])) {
        $_SESSION['csrf'] = bin2hex(random_bytes(24));
    }
    return $_SESSION['csrf'];
}

function check_csrf(string $token): bool {
    return !empty($_SESSION['csrf']) && hash_equals($_SESSION['csrf'], $token);
}

function login_locked(): bool {
    $attempts = read_json_file(DATA_DIR . '/login-attempts.json', []);
    $mine = array_filter($attempts[client_ip()] ?? [], fn($t) => $t > time() - 900);
    if (count($mine) >= 6) return true;
    // Many failures from many addresses at once = distributed attack: pause all logins for 15 minutes.
    $all = 0;
    foreach ($attempts as $times) $all += count(array_filter($times, fn($t) => $t > time() - 900));
    return $all >= 40;
}

function record_failed_login(): void {
    ensure_data_dirs();
    $file = DATA_DIR . '/login-attempts.json';
    $attempts = read_json_file($file, []);
    foreach ($attempts as $ip => $times) {
        $attempts[$ip] = array_values(array_filter($times, fn($t) => $t > time() - 900));
        if (!$attempts[$ip]) unset($attempts[$ip]);
    }
    $attempts[client_ip()][] = time();
    write_json_file($file, $attempts);
}

function clear_failed_logins(): void {
    $file = DATA_DIR . '/login-attempts.json';
    $attempts = read_json_file($file, []);
    unset($attempts[client_ip()]);
    write_json_file($file, $attempts);
}

function valid_new_password(string $p): ?string {
    if (mb_strlen($p) < 10) return 'Паролата трябва да е поне 10 символа.';
    return null;
}


// ---------- потребители (Катя, Милица …) ----------
define('USERS_FILE', DATA_DIR . '/users.json');

function users_all(): array {
    $u = read_json_file(USERS_FILE, null);
    if (is_array($u) && $u) return array_values($u);
    $cfg = admin_config();
    return $cfg ? [['id' => 'katya', 'name' => 'Катя', 'role' => 'admin', 'hash' => $cfg['hash']]] : [];
}

function users_save(array $users): bool {
    ensure_data_dirs();
    return (bool) write_json_file(USERS_FILE, array_values($users));
}

function user_find(string $id): ?array {
    foreach (users_all() as $u) if (($u['id'] ?? '') === $id) return $u;
    return null;
}

const CRM_SECTIONS = ['dashboard', 'deals', 'orders', 'purchases', 'stock', 'invoices', 'documents', 'clients'];

// Права: администраторите и потребителите без записани права имат пълен достъп.
function user_perms(array $u): array {
    if (($u['role'] ?? '') === 'admin' || !isset($u['perms']) || !is_array($u['perms'])) {
        return ['sections' => array_fill_keys(CRM_SECTIONS, 'edit'), 'finance' => true, 'delete' => true, 'ownOnly' => false, 'site' => true];
    }
    $p = $u['perms'];
    $s = [];
    foreach (CRM_SECTIONS as $k) { $v = $p['sections'][$k] ?? 'none'; $s[$k] = in_array($v, ['none', 'view', 'edit'], true) ? $v : 'none'; }
    $fin = !empty($p['finance']);
    if (!$fin) $s['invoices'] = 'none';
    if ($s['dashboard'] === 'edit') $s['dashboard'] = 'view';
    return ['sections' => $s, 'finance' => $fin, 'delete' => !empty($p['delete']), 'ownOnly' => !empty($p['ownOnly']), 'site' => !empty($p['site'])];
}

function user_can_site(): bool {
    $u = user_find((string) ($_SESSION['user'] ?? 'katya'));
    return $u ? user_perms($u)['site'] : true;
}

function current_user(): array {
    $id = (string) ($_SESSION['user'] ?? 'katya');
    $u = user_find($id);
    return $u ? ['id' => $u['id'], 'name' => $u['name'], 'role' => $u['role'] ?? 'user', 'perms' => user_perms($u)]
        : ['id' => $id, 'name' => $id, 'role' => 'user', 'perms' => user_perms(['role' => 'user', 'perms' => []])];
}

// E-mails the office when someone signs in to the admin from an address not seen before for that user.
function notify_new_login(string $userId, string $name): void {
    $file = DATA_DIR . '/known-logins.json';
    $known = read_json_file($file, []);
    $ip = client_ip();
    $key = $userId . '|' . $ip;
    $isNew = empty($known[$key]);
    $known[$key] = time();
    // Forget addresses not used for 180 days.
    foreach ($known as $k => $t) if ($t < time() - 180 * 86400) unset($known[$k]);
    write_json_file($file, $known);
    if (!$isNew || count($known) === 1) return;
    $content = load_content();
    $to = $content['settings']['inquiryEmail'] ?? '';
    if (!filter_var($to, FILTER_VALIDATE_EMAIL)) $to = 'office@darinero.com';
    $agent = substr((string) ($_SERVER['HTTP_USER_AGENT'] ?? ''), 0, 200);
    @send_plain_mail($to, 'Вход в админ панела на darinero.com от нов адрес',
        "Потребител: " . $name . "\nIP адрес: " . $ip . "\nБраузър: " . $agent . "\nВреме: " . date('d.m.Y H:i')
        . "\n\nАко това не сте вие, сменете паролата веднага от админ панела (Mailchimp, версии и парола).");
}
