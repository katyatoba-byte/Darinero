<?php
// Shared helpers for CRM documents (stored outside the public folder, served only to logged-in users).
define('CRM_DOC_DIR', DATA_DIR . '/crm-docs');
const CRM_DOC_TYPES = [
    'pdf' => 'application/pdf', 'jpg' => 'image/jpeg', 'jpeg' => 'image/jpeg', 'png' => 'image/png', 'webp' => 'image/webp', 'gif' => 'image/gif',
    'doc' => 'application/msword', 'docx' => 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'xls' => 'application/vnd.ms-excel', 'xlsx' => 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'odt' => 'application/vnd.oasis.opendocument.text', 'ods' => 'application/vnd.oasis.opendocument.spreadsheet',
    'txt' => 'text/plain', 'csv' => 'text/csv', 'zip' => 'application/zip', 'eml' => 'message/rfc822',
];
const CRM_DOC_INLINE = ['pdf', 'jpg', 'jpeg', 'png', 'webp', 'gif', 'txt'];
const CRM_DOC_MAX = 40 * 1024 * 1024;

function crm_doc_dir(): string {
    if (!is_dir(CRM_DOC_DIR)) @mkdir(CRM_DOC_DIR, 0750, true);
    $ht = CRM_DOC_DIR . '/.htaccess';
    if (!is_file($ht)) @file_put_contents($ht, "Require all denied\nDeny from all\n");
    return CRM_DOC_DIR;
}

/** Stores an uploaded file ($_FILES entry). Returns ['ok'=>bool, 'error'?, 'file'?]. */
function crm_doc_store(?array $f): array {
    if (!$f || ($f['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK) {
        $code = $f['error'] ?? -1;
        $msg = in_array($code, [UPLOAD_ERR_INI_SIZE, UPLOAD_ERR_FORM_SIZE], true) ? 'Файлът е над лимита на сървъра.' : 'Файлът не беше качен.';
        return ['ok' => false, 'error' => $msg];
    }
    if ($f['size'] > CRM_DOC_MAX) return ['ok' => false, 'error' => 'Файлът е над 40 MB.'];
    $orig = (string) ($f['name'] ?? 'document');
    $ext = strtolower(pathinfo($orig, PATHINFO_EXTENSION));
    if (!isset(CRM_DOC_TYPES[$ext])) return ['ok' => false, 'error' => 'Неподдържан тип файл (.' . $ext . '). Позволени: PDF, снимки, Word, Excel, ZIP.'];
    if ($ext === 'pdf' && (string) file_get_contents($f['tmp_name'], false, null, 0, 5) !== '%PDF-') return ['ok' => false, 'error' => 'Файлът не е валиден PDF.'];
    $stored = bin2hex(random_bytes(12)) . '.' . $ext;
    $dest = crm_doc_dir() . '/' . $stored;
    if (!move_uploaded_file($f['tmp_name'], $dest)) return ['ok' => false, 'error' => 'Неуспешен запис на файла.'];
    @chmod($dest, 0640);
    $name = trim(preg_replace('/[\x00-\x1f\/\\\\]+/u', ' ', $orig)) ?: ('document.' . $ext);
    return ['ok' => true, 'file' => ['stored' => $stored, 'name' => mb_substr($name, 0, 180), 'size' => (int) $f['size'], 'ext' => $ext]];
}

function crm_doc_valid_name(string $s): bool { return (bool) preg_match('/^[a-f0-9]{24}\.[a-z0-9]{2,5}$/', $s); }