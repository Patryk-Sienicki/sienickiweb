<?php

declare(strict_types=1);
require __DIR__ . '/mail-lib.php';
if (isset($_GET['crm'])) { require __DIR__ . '/lib/crm/track.php'; exit; }
if (isset($_GET['sq'])) { require __DIR__ . '/st.php'; exit; }
header('X-Content-Type-Options: nosniff');
header('Referrer-Policy: no-referrer');

$tok = static fn(string $k) => preg_replace('/[^A-Za-z0-9_-]/', '', (string)($_GET[$k] ?? ''));
function rcp(string $t): ?array { if ($t === '') return null; $r = q('SELECT * FROM recipients WHERE token=?', [$t])->fetch(); return $r ?: null; }
function is_bot(): bool { return (bool)preg_match('/bot|crawl|spider|preview|scanner|barracuda|proofpoint|mimecast/i', (string)($_SERVER['HTTP_USER_AGENT'] ?? '')); }

if (isset($_GET['o'])) {
    try {
        if ($r = rcp($tok('o'))) {
            q('UPDATE recipients SET opens=opens+1, opened_at=COALESCE(opened_at,?) WHERE id=?', [now(), $r['id']]);
            if ((int)$r['opens'] === 0 && $r['contact_id']) q('UPDATE contacts SET opens=opens+1 WHERE id=?', [$r['contact_id']]);
        }
    } catch (Throwable $e) {}
    header('Content-Type: image/gif'); header('Cache-Control: no-store, max-age=0');
    echo base64_decode('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7'); exit;
}

if (isset($_GET['c'])) {
    $dest = rtrim(mcfg()['base_url'], '/') . '/';
    try {
        if ($r = rcp($tok('c'))) {
            $camp = q('SELECT links FROM campaigns WHERE id=?', [$r['campaign_id']])->fetch();
            $links = json_decode((string)($camp['links'] ?? '[]'), true) ?: [];
            $i = (int)($_GET['l'] ?? -1);
            if (isset($links[$i])) {
                $dest = personalize($links[$i], $r, false);
                if (!is_bot()) {
                    q('INSERT INTO clicks(recipient_id,link,at) VALUES(?,?,?)', [$r['id'], $i, now()]);
                    q('UPDATE recipients SET clicks=clicks+1, clicked_at=COALESCE(clicked_at,?), opens=MAX(opens,1), opened_at=COALESCE(opened_at,?) WHERE id=?', [now(), now(), $r['id']]);
                    if ((int)$r['clicks'] === 0 && $r['contact_id']) q('UPDATE contacts SET clicks=clicks+1 WHERE id=?', [$r['contact_id']]);
                }
            }
        }
    } catch (Throwable $e) {}
    if (!preg_match('~^(https?://|mailto:|tel:)~i', $dest)) $dest = rtrim(mcfg()['base_url'], '/') . '/';
    header('Location: ' . $dest, true, 302); exit;
}

if (isset($_GET['u'])) {
    $t = $tok('u');
    $r = $t === 'test' ? null : rcp($t);
    $done = false;
    if ($_SERVER['REQUEST_METHOD'] === 'POST' && $r) {
        q('UPDATE recipients SET unsub_at=COALESCE(unsub_at,?) WHERE id=?', [now(), $r['id']]);
        q("UPDATE contacts SET status='unsubscribed', updated=?, notes=TRIM(notes || char(10) || ?) WHERE email=?", [now(), 'Wypisał(a) się ' . date('Y-m-d H:i'), $r['email']]);
        $done = true;
        if (isset($_POST['List-Unsubscribe'])) { http_response_code(200); exit('OK'); }
    }
    header('Content-Type: text/html; charset=utf-8');
    header("Content-Security-Policy: default-src 'none'; style-src 'unsafe-inline'; form-action 'self'");
    $email = $r ? e($r['email']) : '';
    $title = $done ? 'Wypisano z listy' : ($r ? 'Wypisać się z listy?' : ($t === 'test' ? 'To jest wiadomość testowa' : 'Link jest nieaktualny'));
    $text = $done ? "Adres <b>$email</b> nie będzie już otrzymywać naszych wiadomości. Przykro nam, że odchodzisz."
          : ($r ? "Adres <b>$email</b> przestanie otrzymywać wiadomości od SienickiWeb."
                : ($t === 'test' ? 'W prawdziwej kampanii ten link wypisuje odbiorcę z listy.' : 'Nie znaleźliśmy tej subskrypcji. Napisz do nas, a usuniemy adres ręcznie.'));
    ?><!DOCTYPE html><html lang="pl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title><?= e($title) ?> – SienickiWeb</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#eef1f8;font:16px/1.6 'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#2a2f45}
.c{background:#fff;max-width:440px;margin:20px;padding:38px 34px;border-radius:24px;box-shadow:0 30px 70px -30px rgba(30,40,120,.35);text-align:center}
.l{width:54px;height:54px;border-radius:16px;background:linear-gradient(135deg,#4c6bff,#2a2fd6);margin:0 auto 18px;display:grid;place-items:center;color:#fff;font:800 24px sans-serif}
h1{font-size:24px;margin:0 0 10px;color:#0d1020;letter-spacing:-.3px}p{margin:0 0 22px}button,a.b{display:inline-block;border:0;border-radius:14px;padding:14px 26px;font:700 16px inherit;cursor:pointer;background:#3b5bff;color:#fff;text-decoration:none}
a.s{display:block;margin-top:16px;color:#636a85;font-size:14px}</style></head><body><div class="c"><div class="l">S</div><h1><?= e($title) ?></h1><p><?= $text ?></p>
<?php if ($r && !$done): ?><form method="post"><button type="submit">Tak, wypisz mnie</button></form><a class="s" href="<?= e(mcfg()['base_url']) ?>">Nie, zostaję</a>
<?php else: ?><a class="b" href="<?= e(mcfg()['base_url']) ?>">Przejdź na stronę</a><?php endif; ?></div></body></html><?php
    exit;
}
http_response_code(404);
