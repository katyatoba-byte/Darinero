<?php
// Serves a CRM document to logged-in users only. ?f=<stored>&dl=1 to download, otherwise view in the browser.
require __DIR__ . '/_auth.php';
require __DIR__ . '/crm-docs-lib.php';

if (!is_logged_in()) { http_response_code(403); header('Content-Type: text/plain; charset=utf-8'); echo 'Влезте в админ панела, за да отворите документа.'; exit; }
$f = (string) ($_GET['f'] ?? '');
$path = CRM_DOC_DIR . '/' . $f;
if (!crm_doc_valid_name($f) || !is_file($path)) { http_response_code(404); header('Content-Type: text/plain; charset=utf-8'); echo 'Документът не е намерен.'; exit; }
$ext = strtolower(pathinfo($f, PATHINFO_EXTENSION));
$name = (string) ($_GET['n'] ?? ('document.' . $ext));
$name = trim(preg_replace('/[\x00-\x1f"\\\\\/]+/u', ' ', $name)) ?: ('document.' . $ext);
if (strtolower(pathinfo($name, PATHINFO_EXTENSION)) !== $ext) $name .= '.' . $ext;
$inline = empty($_GET['dl']) && in_array($ext, CRM_DOC_INLINE, true);
$ascii = preg_replace('/[^A-Za-z0-9._-]+/', '_', $name);

header('Content-Type: ' . (CRM_DOC_TYPES[$ext] ?? 'application/octet-stream') . ($ext === 'txt' ? '; charset=utf-8' : ''));
header('Content-Length: ' . filesize($path));
header('Content-Disposition: ' . ($inline ? 'inline' : 'attachment') . '; filename="' . $ascii . '"; filename*=UTF-8\'\'' . rawurlencode($name));
header('Cache-Control: private, max-age=600');
header_remove('X-Frame-Options');
header('X-Frame-Options: SAMEORIGIN');
readfile($path);