<?php
require __DIR__ . '/_auth.php';
if (!is_logged_in()) { header('Location: /admin/'); exit; }
$csrf = csrf_token();
$me = current_user();
$h = fn($s) => htmlspecialchars((string) $s, ENT_QUOTES, 'UTF-8');
?><!doctype html>
<html lang="bg">
<head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>Клиенти и поръчки | DARINERO</title>
<link rel="stylesheet" href="/admin/crm.css?v=8">
</head>
<body>
<header class="crm-top">
  <a class="brand" href="/admin/crm.php">DARINERO<span>.</span> <small>клиенти и поръчки</small></a>
  <nav id="nav"></nav>
  <div class="top-right">
    <?php if (!empty($me['perms']['site'])): ?><a class="to-site" href="/admin/">Съдържание на сайта</a><?php endif; ?>
    <span class="me"><?= $h($me['name']) ?></span>
    <form method="post" action="/admin/" class="inline">
      <input type="hidden" name="csrf" value="<?= $h($csrf) ?>">
      <input type="hidden" name="do" value="logout">
      <button class="ghost">Изход</button>
    </form>
  </div>
</header>
<main id="app"><p class="muted">Зареждане…</p></main>
<script>window.CSRF = <?= json_encode($csrf) ?>;</script>
<script src="/admin/crm.js?v=12"></script>
</body>
</html>