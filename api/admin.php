<?php

declare(strict_types=1);
$CFG = require __DIR__ . '/config.php';

header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');
header('Cache-Control: no-store');
header('X-Frame-Options: DENY');

$https = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') || (($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https');
session_name('sw_admin');
session_set_cookie_params(['lifetime' => 0, 'path' => '/', 'secure' => $https, 'httponly' => true, 'samesite' => 'Strict']);
session_start();

function out(array $d = [], int $code = 200): void { http_response_code($code); echo json_encode(['ok' => $code < 400] + $d, JSON_UNESCAPED_UNICODE); exit; }
function fail(string $e, int $code = 400): void { out(['ok' => false, 'error' => $e], $code); }

const GUARD = "<?php http_response_code(404); exit; ?>\n";
function jread(string $f, $def) { if (!is_file($f)) return $def; $raw = (string)file_get_contents($f); if (strncmp($raw, '<?php', 5) === 0) $raw = substr($raw, strpos($raw, "\n") + 1); $d = json_decode($raw, true); return $d === null ? $def : $d; }
function jwrite(string $f, $data): bool {
    $dir = dirname($f); if (!is_dir($dir)) @mkdir($dir, 0755, true);
    $tmp = $f . '.' . bin2hex(random_bytes(4)) . '.tmp';
    $json = json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRETTY_PRINT);
    if (substr($f, -4) === '.php') $json = GUARD . $json;
    if (file_put_contents($tmp, $json, LOCK_EX) === false) return false;
    return rename($tmp, $f);
}
function body(): array { $b = json_decode((string)file_get_contents('php://input'), true); return is_array($b) ? $b : []; }

$S = $CFG['storage'];
if (!is_dir($S)) @mkdir($S, 0755, true);
$authF = "$S/auth.php"; $msgF = "$S/messages.php"; $histF = "$S/history.php"; $rlF = "$S/login_rl.php";
$auth = jread($authF, []);
$action = $_GET['action'] ?? '';
$ip = $_SERVER['REMOTE_ADDR'] ?? '0.0.0.0';

if (empty($_SESSION['csrf'])) $_SESSION['csrf'] = bin2hex(random_bytes(16));
$csrf = $_SESSION['csrf'];

if ($action === 'me') out(['user' => $_SESSION['user'] ?? null, 'csrf' => $csrf, 'setup' => empty($auth['hash'])]);

if ($action === 'login') {
    if ($_SERVER['REQUEST_METHOD'] !== 'POST') fail('method', 405);
    $rl = jread($rlF, []); $now = time();
    foreach ($rl as $k => $v) $rl[$k] = array_values(array_filter($v, fn($t) => $t > $now - 900));
    if (count($rl[$ip] ?? []) >= $CFG['login_fails']) fail('rate', 429);
    $b = body(); $user = trim((string)($b['user'] ?? '')); $pass = (string)($b['pass'] ?? '');
    if (empty($auth['hash'])) {
        if (mb_strlen($pass) < 10) fail('weak');
        $auth = ['user' => $user ?: $CFG['user'], 'hash' => password_hash($pass, PASSWORD_DEFAULT), 'created' => date('c')];
        if (!jwrite($authF, $auth)) fail('storage', 500);
    } elseif (!hash_equals((string)$auth['user'], $user) || !password_verify($pass, (string)$auth['hash'])) {
        $rl[$ip][] = $now; jwrite($rlF, $rl); usleep(400000); fail('auth', 401);
    }
    unset($rl[$ip]); jwrite($rlF, $rl);
    session_regenerate_id(true);
    $_SESSION['user'] = $auth['user']; $_SESSION['csrf'] = bin2hex(random_bytes(16));
    out(['user' => $auth['user'], 'csrf' => $_SESSION['csrf']]);
}

if (empty($_SESSION['user'])) fail('login', 401);
if ($_SERVER['REQUEST_METHOD'] === 'POST' && !hash_equals($csrf, (string)($_SERVER['HTTP_X_CSRF'] ?? ''))) fail('csrf', 403);

switch ($action) {
    case 'logout':
        $_SESSION = []; session_destroy(); out();

    case 'load':
        $hist = array_map(fn($h) => ['id' => $h['id'], 'date' => $h['date'], 'label' => $h['label']], jread($histF, []));
        out(['content' => jread($CFG['content'], null), 'messages' => jread($msgF, []), 'history' => $hist]);

    case 'save':
        $b = body(); $c = $b['content'] ?? null;
        if (!is_array($c) || !isset($c['settings'], $c['portfolio']) || !is_array($c['portfolio'])) fail('invalid');
        $json = json_encode($c, JSON_UNESCAPED_UNICODE);
        if (strlen($json) > 5 * 1024 * 1024) fail('too_big');
        if (!jwrite($CFG['content'], $c)) fail('write', 500);
        $id = date('YmdHis') . '-' . bin2hex(random_bytes(3));
        jwrite("$S/backups/$id.php", $c);
        $hist = jread($histF, []);
        array_unshift($hist, ['id' => $id, 'date' => date('c'), 'label' => mb_substr(trim((string)($b['label'] ?? 'Publikacja')), 0, 120)]);
        foreach (array_slice($hist, $CFG['history']) as $old) @unlink("$S/backups/{$old['id']}.php");
        $hist = array_slice($hist, 0, $CFG['history']);
        jwrite($histF, $hist);
        out(['history' => $hist]);

    case 'version':
        $id = preg_replace('/[^0-9a-f-]/', '', (string)($_GET['id'] ?? ''));
        $c = jread("$S/backups/$id.php", null);
        if ($c === null) fail('not_found', 404);
        out(['content' => $c]);

    case 'msg':
        $b = body(); $id = (string)($b['id'] ?? ''); $op = (string)($b['op'] ?? '');
        if (!in_array($op, ['new', 'read', 'done', 'delete'], true)) fail('invalid');
        $lk = fopen("$S/.lock", 'c'); flock($lk, LOCK_EX);
        $list = jread($msgF, []);
        $list = $op === 'delete' ? array_values(array_filter($list, fn($m) => ($m['id'] ?? '') !== $id))
                                 : array_map(function ($m) use ($id, $op) { if (($m['id'] ?? '') === $id) $m['status'] = $op; return $m; }, $list);
        jwrite($msgF, $list); flock($lk, LOCK_UN); fclose($lk);
        out();

    case 'call':
        $b = body(); $id = (string)($b['id'] ?? ''); $st = (string)($b['status'] ?? '');
        if (!in_array($st, ['pending', 'confirmed', 'done', 'cancelled'], true)) fail('invalid');
        $nd = isset($b['date']) ? (string)$b['date'] : null; $nt = isset($b['time']) ? (string)$b['time'] : null;
        if ($nd !== null && !preg_match('/^\d{4}-\d{2}-\d{2}$/', $nd)) fail('invalid');
        if ($nt !== null && !preg_match('/^([01]?\d|2[0-3]):[0-5]\d$/', $nt)) fail('invalid');
        $note = isset($b['note']) ? mb_substr(trim((string)$b['note']), 0, 1000) : null;
        $link = isset($b['link']) ? trim((string)$b['link']) : null;
        if ($link !== null && $link !== '' && !preg_match('~^https://[^\s"<>]{4,400}$~', $link)) fail('invalid');
        $lk = fopen("$S/.lock", 'c'); flock($lk, LOCK_EX);
        $list = jread($msgF, []); $hit = null;
        foreach ($list as &$m) {
            if (($m['id'] ?? '') !== $id) continue;
            $c = is_array($m['call'] ?? null) ? $m['call'] : ['date' => $nd ?? date('Y-m-d'), 'time' => $nt ?? '10:00', 'ch' => 'Telefon', 'topic' => ''];
            if ($nd !== null) $c['date'] = $nd;
            if ($nt !== null) $c['time'] = $nt;
            if ($note !== null) $c['note'] = $note;
            if ($link !== null) $c['link'] = $link;
            $c['status'] = $st; $c['updated'] = date('c');
            $m['call'] = $c;
            if (($m['status'] ?? '') === 'new') $m['status'] = 'read';
            $hit = $m;
        }
        unset($m);
        if ($hit) jwrite($msgF, $list);
        flock($lk, LOCK_UN); fclose($lk);
        if (!$hit) fail('not_found', 404);
        out(['message' => $hit]);

    case 'upload':
        $f = $_FILES['file'] ?? null;
        if (!$f || $f['error'] !== UPLOAD_ERR_OK) fail('upload');
        if ($f['size'] > $CFG['max_upload']) fail('too_big');
        $mime = (new finfo(FILEINFO_MIME_TYPE))->file($f['tmp_name']);
        $ext = ['image/png' => 'png', 'image/jpeg' => 'jpg', 'image/webp' => 'webp'][$mime] ?? null;
        if (!$ext) fail('type');
        $size = @getimagesize($f['tmp_name']);
        if (!$size) fail('type');
        $kind = preg_replace('/[^a-z]/', '', (string)($_POST['kind'] ?? 'desktop')) ?: 'desktop';
        $pid  = preg_replace('/[^a-z0-9-]/', '', strtolower((string)($_POST['id'] ?? 'img'))) ?: 'img';
        $name = "$pid-$kind-" . date('YmdHis') . ".$ext";
        if (!is_dir($CFG['uploads'])) @mkdir($CFG['uploads'], 0755, true);
        if (!move_uploaded_file($f['tmp_name'], $CFG['uploads'] . '/' . $name)) fail('write', 500);
        out(['path' => 'img/pf/' . $name, 'w' => $size[0], 'h' => $size[1]]);

    case 'msgs':
        out(['messages' => jread($msgF, [])]);

    case 'stats':
        $from = (string)($_GET['from'] ?? gmdate('Y-m-d', time() - 29 * 86400));
        $to   = (string)($_GET['to'] ?? gmdate('Y-m-d'));
        if (!preg_match('~^\d{4}-\d{2}-\d{2}$~', $from) || !preg_match('~^\d{4}-\d{2}-\d{2}$~', $to)) fail('invalid');
        $a = strtotime($from); $b = strtotime($to);
        if ($b < $a || ($b - $a) > 400 * 86400) fail('range');
        $out = []; $n = 0;
        for ($d = $a; $d <= $b; $d += 86400) {
            $f = "$S/stats/" . gmdate('Y-m-d', $d) . '.php';
            if (!is_file($f)) continue;
            $h = fopen($f, 'r'); fgets($h);
            while (($line = fgets($h)) !== false) { $ev = json_decode($line, true); if ($ev) { $out[] = $ev; if (++$n > 300000) break 2; } }
            fclose($h);
        }
        out(['events' => $out, 'truncated' => $n > 300000]);

    case 'live':
        $f = "$S/stats/" . gmdate('Y-m-d') . '.php'; $since = time() - 300; $v = []; $last = [];
        if (is_file($f)) { $h = fopen($f, 'r'); fgets($h); while (($line = fgets($h)) !== false) { $ev = json_decode($line, true); if ($ev && $ev['t'] >= $since) { $v[$ev['v']] = 1; if ($ev['e'] === 'pv') $last[] = $ev; } } fclose($h); }
        out(['now' => count($v), 'recent' => array_slice(array_reverse($last), 0, 10)]);

    case 'data':
        $key = (string)($_GET['key'] ?? '');
        if (!in_array($key, ['crm', 'quotes', 'finance', 'tasks', 'log', 'prefs'], true)) fail('key');
        $f = "$S/data_$key.php";
        if ($_SERVER['REQUEST_METHOD'] === 'POST') {
            $b = body();
            if (!array_key_exists('value', $b)) fail('invalid');
            if (strlen((string)json_encode($b['value'])) > 4 * 1024 * 1024) fail('too_big');
            if (!jwrite($f, $b['value'])) fail('write', 500);
            out();
        }
        out(['value' => jread($f, null)]);

    case 'password':
        $b = body();
        if (!password_verify((string)($b['old'] ?? ''), (string)$auth['hash'])) fail('auth', 401);
        if (mb_strlen((string)($b['pass'] ?? '')) < 10) fail('weak');
        $auth['hash'] = password_hash((string)$b['pass'], PASSWORD_DEFAULT); $auth['changed'] = date('c');
        if (!jwrite($authF, $auth)) fail('storage', 500);
        out();
}
fail('unknown', 404);
