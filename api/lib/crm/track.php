<?php
declare(strict_types=1);
require_once __DIR__ . '/crm.php';
$crmMode = (string)($_GET['crm'] ?? '');
if ($crmMode === 'r') {
$m = (string)($_GET['m'] ?? ''); $u = (string)($_GET['u'] ?? ''); $s = (string)($_GET['s'] ?? '');
if (!preg_match('~^https?://~i', $u) || !hash_equals(crm_sig('r' . $m . $u), $s)) { http_response_code(400); header('Content-Type: text/plain; charset=utf-8'); echo 'Nieprawidłowy link.'; exit; }
try { crm_tx(function (array &$S) use ($m) { foreach ($S['messages'] as &$x) if ($x['id'] === $m && $x['dir'] === 'out') { if (crm_ms() - $x['at'] > 30000) { $x['clicks'] = ($x['clicks'] ?? 0) + 1; $x['opens'] = max(1, (int)($x['opens'] ?? 0)); } break; } }); } catch (Throwable $e) { }
header('Location: ' . $u, true, 302); header('X-Robots-Tag: noindex');

exit;
}
if ($crmMode === 't') {
$m = (string)($_GET['m'] ?? ''); $s = (string)($_GET['s'] ?? '');
if ($m !== '' && hash_equals(crm_sig('o' . $m), $s)) {
    try { crm_tx(function (array &$S) use ($m) { foreach ($S['messages'] as &$x) if ($x['id'] === $m && $x['dir'] === 'out') { if (crm_ms() - $x['at'] > 20000) { $x['opens'] = ($x['opens'] ?? 0) + 1; $x['lastOpen'] = crm_ms(); } break; } }); } catch (Throwable $e) { }
}
header('Content-Type: image/gif'); header('Cache-Control: no-store, no-cache, must-revalidate'); header('X-Robots-Tag: noindex');
echo base64_decode('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7');

exit;
}
if ($crmMode === 'w') {
?><?php
header('Content-Type: text/html; charset=utf-8'); header('X-Robots-Tag: noindex'); header('Cache-Control: no-store');
$eid = (string)($_GET['e'] ?? ''); $sig = (string)($_GET['s'] ?? '');
$valid = $eid !== '' && hash_equals(crm_sig('u' . $eid), $sig);
$T = [
 'pl' => ['Wypisz mnie', 'Czy na pewno chcesz przestać otrzymywać od nas wiadomości?', 'Potwierdź wypis', 'Gotowe – adres %s został wypisany. Nie wyślemy już kolejnych wiadomości.', 'Link jest nieprawidłowy lub wygasł. Napisz do nas: kontakt@sienickiweb.pl'],
 'en' => ['Unsubscribe', 'Do you really want to stop receiving our emails?', 'Confirm', 'Done – %s has been unsubscribed. You will not receive further emails.', 'This link is invalid or expired. Write to us: kontakt@sienickiweb.pl'],
 'de' => ['Abmelden', 'Möchten Sie wirklich keine E-Mails mehr von uns erhalten?', 'Abmeldung bestätigen', 'Erledigt – %s wurde abgemeldet. Sie erhalten keine weiteren E-Mails.', 'Der Link ist ungültig oder abgelaufen. Schreiben Sie uns: kontakt@sienickiweb.pl'],
 'nl' => ['Afmelden', 'Wilt u echt geen e-mails meer van ons ontvangen?', 'Afmelding bevestigen', 'Klaar – %s is afgemeld. U ontvangt geen e-mails meer.', 'Deze link is ongeldig of verlopen. Schrijf ons: kontakt@sienickiweb.pl'],
 'ru' => ['Отписаться', 'Вы действительно хотите отказаться от наших писем?', 'Подтвердить', 'Готово – адрес %s отписан. Больше писем не будет.', 'Ссылка недействительна. Напишите нам: kontakt@sienickiweb.pl'],
];
$lang = 'en'; $email = ''; $done = false;
if ($valid) {
    $r = crm_tx(function (array &$S) use ($eid) { $e = crm_get($S['enrollments'], $eid); if (!$e) return null; $p = crm_get($S['prospects'], $e['pid']); return ['lang' => $e['lang'], 'email' => $p['email'] ?? '']; }, false);
    if ($r) { $lang = $r['lang']; $email = $r['email']; } else $valid = false;
}
$isPost = $_SERVER['REQUEST_METHOD'] === 'POST';
if ($valid && $isPost) {
    crm_tx(function (array &$S) use ($eid) {
        foreach ($S['enrollments'] as &$e) if ($e['id'] === $eid) { $p = crm_get($S['prospects'], $e['pid']); if ($p) crm_add_exclusion($S, 'email', $p['email'], 'unsub', 'Link wypisu', true); }
        unset($e);
        foreach ($S['enrollments'] as &$e) { $p = crm_get($S['prospects'], $e['pid']); if ($p && crm_excluded($S, $p['email']) && in_array($e['status'], ['pending', 'queued', 'active', 'waiting_task', 'paused', 'check'], true)) { $e['status'] = 'unsub'; $e['nextAt'] = null; } }
        unset($e);
    });
    $done = true;
    if (($_POST['List-Unsubscribe'] ?? '') === 'One-Click') { http_response_code(200); echo 'OK'; exit; }
}
$t = $T[$lang] ?? $T['en'];
?><!doctype html><html lang="<?= $lang ?>"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title><?= htmlspecialchars($t[0]) ?> · SienickiWeb</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;font:16px/1.55 system-ui,Segoe UI,Arial,sans-serif;background:#eef1f8;color:#0d1020;padding:1rem}.b{background:#fff;border:1px solid #e4e7f1;border-radius:20px;padding:2rem;max-width:440px;width:100%;box-shadow:0 20px 50px -25px rgba(20,35,10,.35);text-align:center}h1{font-size:1.4rem;margin:.6rem 0}button{background:#3b5bff;color:#fff;border:0;border-radius:12px;padding:.8rem 1.4rem;font:600 16px system-ui;cursor:pointer;min-height:44px}.m{color:#636a85}svg{width:56px;height:56px}</style></head><body><div class="b">
<div style="width:54px;height:54px;border-radius:16px;background:linear-gradient(135deg,#4c6bff,#2a2fd6);margin:0 auto 14px;display:grid;place-items:center;color:#fff;font:800 24px sans-serif">S</div>
<h1><?= htmlspecialchars($t[0]) ?></h1>
<?php if (!$valid): ?><p class="m"><?= htmlspecialchars($t[4]) ?></p>
<?php elseif ($done): ?><p><?= htmlspecialchars(sprintf($t[3], $email)) ?></p>
<?php else: ?><p class="m"><?= htmlspecialchars($t[1]) ?><br><b><?= htmlspecialchars($email) ?></b></p><form method="post"><button type="submit"><?= htmlspecialchars($t[2]) ?></button></form><?php endif; ?>
</div></body></html>

<?php
exit;
}
http_response_code(404);
