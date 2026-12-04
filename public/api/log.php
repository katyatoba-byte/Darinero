<?php
// Receives JavaScript errors from visitors' browsers (sendBeacon) so problems are noticed
// even when nobody reports them. Stores only the message, page and browser – no personal data.
require __DIR__ . '/_lib.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST' || !same_origin_request()) {
    http_response_code(204);
    exit;
}
if (!rate_limit('jslog', 20, 600)) {
    http_response_code(204);
    exit;
}
$input = json_decode(file_get_contents('php://input') ?: '', true);
if (!is_array($input)) {
    http_response_code(204);
    exit;
}
ensure_data_dirs();
$file = DATA_DIR . '/js-errors.log';
// Keep the log small: at most ~500 KB.
if (is_file($file) && filesize($file) > 500000) {
    $lines = file($file, FILE_IGNORE_NEW_LINES) ?: [];
    file_put_contents($file, implode("\n", array_slice($lines, -1000)) . "\n", LOCK_EX);
}
$line = json_encode([
    'date' => date('c'),
    'msg' => clean_text($input['msg'] ?? '', 300),
    'src' => clean_text($input['src'] ?? '', 200),
    'page' => clean_text($input['page'] ?? '', 200),
    'ua' => clean_text($_SERVER['HTTP_USER_AGENT'] ?? '', 160),
], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
file_put_contents($file, $line . "\n", FILE_APPEND | LOCK_EX);
@chmod($file, 0640);
http_response_code(204);
