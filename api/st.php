<?php

declare(strict_types=1);
require __DIR__ . '/seq-lib.php';
header('X-Content-Type-Options: nosniff');
header('Referrer-Policy: no-referrer');
seq_db();

$bot = (bool)preg_match('/bot|crawl|spider|preview|scanner|barracuda|proofpoint|mimecast/i', (string)($_SERVER['HTTP_USER_AGENT'] ?? ''));

if (isset($_GET['o'])) {
    $id = (int)$_GET['o'];
    if (!$bot && hash_equals(seq_sig('o' . $id), (string)($_GET['s'] ?? ''))) { try { q('UPDATE seq_msg SET opens=opens+1 WHERE id=? AND dir=?', [$id, 'out']); } catch (Throwable $e) {} }
    header('Content-Type: image/gif'); header('Cache-Control: no-store, max-age=0');
    echo base64_decode('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7'); exit;
}

if (isset($_GET['c'])) {
    $id = (int)$_GET['c']; $u = (string)($_GET['u'] ?? '');
    $dest = rtrim(mcfg()['base_url'], '/') . '/';
    if (preg_match('~^https?://~i', $u) && hash_equals(seq_sig('c' . $id . $u), (string)($_GET['s'] ?? ''))) {
        $dest = $u;
        if (!$bot) { try { q('UPDATE seq_msg SET clicks=clicks+1, opens=MAX(opens,1) WHERE id=? AND dir=?', [$id, 'out']); } catch (Throwable $e) {} }
    }
    header('Cache-Control: no-store'); header('Location: ' . $dest, true, 302); exit;
}

if (isset($_GET['x'])) {
    $t = preg_replace('/[^A-Za-z0-9_-]/', '', (string)$_GET['x']);
    $e = $t !== '' && $t !== 'test' ? (q('SELECT * FROM seq_enr WHERE token=?', [$t])->fetch() ?: null) : null;
    $done = false;
    if ($_SERVER['REQUEST_METHOD'] === 'POST' && $e) {
        q("UPDATE seq_enr SET status='unsub', next_at=NULL, reason='wypis' WHERE email=? AND status IN ('pending','queued','active','finished','replied')", [$e['email']]);
        $ex = q('SELECT id FROM contacts WHERE email=?', [$e['email']])->fetchColumn();
        if ($ex) q("UPDATE contacts SET status='unsubscribed', updated=?, notes=TRIM(notes || char(10) || ?) WHERE email=?", [now(), 'Wypisał(a) się ' . date('Y-m-d H:i'), $e['email']]);
        else q("INSERT INTO contacts(email,name,company,status,created,updated) VALUES(?,?,?,'unsubscribed',?,?)", [$e['email'], $e['name'], $e['company'], now(), now()]);
        q('INSERT INTO seq_msg(seq_id,enr_id,dir,cls,at,frm,subject,body,handled) VALUES(?,?,?,?,?,?,?,?,1)', [$e['seq_id'], $e['id'], 'in', 'unsub', seq_now(), $e['email'], 'Wypis', 'Odbiorca wypisał się linkiem w stopce.']);
        $done = true;
        if (isset($_POST['List-Unsubscribe'])) { http_response_code(200); exit('OK'); }
    }
    header('Content-Type: text/html; charset=utf-8');
    header("Content-Security-Policy: default-src 'none'; style-src 'unsafe-inline'; form-action 'self'");
    $email = $e ? e($e['email']) : '';
    $title = $done ? 'Wypisano' : ($e ? 'Nie chcesz więcej wiadomości?' : ($t === 'test' ? 'To jest wiadomość testowa' : 'Link jest nieaktualny'));
    $text = $done ? "Adres <b>$email</b> nie dostanie już ode mnie wiadomości. Dziękuję i przepraszam za kłopot."
          : ($e ? "Po kliknięciu adres <b>$email</b> nie dostanie już ode mnie żadnej wiadomości."
                : ($t === 'test' ? 'W prawdziwej wiadomości ten link wypisuje odbiorcę.' : 'Nie znalazłem tego adresu. Napisz do mnie, a usunę go ręcznie.'));
    ?><!DOCTYPE html><html lang="pl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title><?= e($title) ?> - SienickiWeb</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#eef1f8;font:16px/1.6 'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#2a2f45}
.c{background:#fff;max-width:440px;margin:20px;padding:38px 34px;border-radius:24px;box-shadow:0 30px 70px -30px rgba(30,40,120,.35);text-align:center}
.l{width:54px;height:54px;border-radius:16px;background:linear-gradient(135deg,#4c6bff,#2a2fd6);margin:0 auto 18px;display:grid;place-items:center;color:#fff;font:800 24px sans-serif}
h1{font-size:24px;margin:0 0 10px;color:#0d1020;letter-spacing:-.3px}p{margin:0 0 22px}button,a.b{display:inline-block;border:0;border-radius:14px;padding:14px 26px;font:700 16px inherit;cursor:pointer;background:#3b5bff;color:#fff;text-decoration:none}
a.s{display:block;margin-top:16px;color:#636a85;font-size:14px}</style></head><body><div class="c"><div class="l">S</div><h1><?= e($title) ?></h1><p><?= $text ?></p>
<?php if ($e && !$done): ?><form method="post"><button type="submit">Tak, wypisz mnie</button></form><a class="s" href="<?= e(mcfg()['base_url']) ?>">Nie, zostaję</a>
<?php else: ?><a class="b" href="<?= e(mcfg()['base_url']) ?>">Przejdź na stronę</a><?php endif; ?></div></body></html><?php
    exit;
}
http_response_code(404);
