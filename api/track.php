<?php

declare(strict_types=1);
$CFG = require __DIR__ . '/config.php';
header('Content-Type: application/json'); header('Cache-Control: no-store');
if ($_SERVER['REQUEST_METHOD'] !== 'POST') { http_response_code(405); exit('{}'); }

$ua = (string)($_SERVER['HTTP_USER_AGENT'] ?? '');
if ($ua === '' || preg_match('~bot|crawl|spider|slurp|headless|lighthouse|preview|facebookexternalhit|curl|wget|python~i', $ua)) exit('{"ok":true}');

$raw = (string)file_get_contents('php://input', false, null, 0, 20000);
$in = json_decode($raw, true);
if (!is_array($in) || !isset($in['e']) || !is_array($in['e'])) { http_response_code(400); exit('{}'); }

$S = $CFG['storage']; $dir = "$S/stats";
if (!is_dir($dir)) @mkdir($dir, 0755, true);
$ip = $_SERVER['REMOTE_ADDR'] ?? '0.0.0.0';

$day = gmdate('Y-m-d');
$saltF = "$dir/salt.php";
$salt = is_file($saltF) ? json_decode(substr((string)file_get_contents($saltF), strpos((string)file_get_contents($saltF), "\n") + 1), true) : null;
if (!is_array($salt) || ($salt['d'] ?? '') !== $day) { $salt = ['d' => $day, 's' => bin2hex(random_bytes(16))]; file_put_contents($saltF, "<?php http_response_code(404); exit; ?>\n" . json_encode($salt), LOCK_EX); }
$vis = substr(hash('sha256', $salt['s'] . $ip . $ua), 0, 10);

$rl = "$dir/rl_" . substr(hash('sha256', $salt['s'] . $ip), 0, 12);
$cnt = is_file($rl) && filemtime($rl) > time() - 3600 ? (int)file_get_contents($rl) : 0;
if ($cnt > 400) exit('{"ok":true}');
file_put_contents($rl, (string)($cnt + count($in['e'])));

$d = preg_match('~iPad|Tablet|(Android(?!.*Mobile))~i', $ua) ? 'tablet' : (preg_match('~Mobi|iPhone|Android~i', $ua) ? 'mobile' : 'desktop');
$b = preg_match('~Edg/~', $ua) ? 'Edge' : (preg_match('~OPR/|Opera~', $ua) ? 'Opera' : (preg_match('~SamsungBrowser~', $ua) ? 'Samsung' : (preg_match('~Firefox/~', $ua) ? 'Firefox' : (preg_match('~Chrome/|CriOS~', $ua) ? 'Chrome' : (preg_match('~Safari/~', $ua) ? 'Safari' : 'Inna')))));
$o = preg_match('~Windows~', $ua) ? 'Windows' : (preg_match('~iPhone|iPad|iOS~', $ua) ? 'iOS' : (preg_match('~Mac OS X~', $ua) ? 'macOS' : (preg_match('~Android~', $ua) ? 'Android' : (preg_match('~Linux~', $ua) ? 'Linux' : 'Inny'))));

$c = strtoupper(substr((string)($_SERVER['HTTP_CF_IPCOUNTRY'] ?? ''), 0, 2));
if (!preg_match('~^[A-Z]{2}$~', $c) || $c === 'XX') { $c = ''; if (preg_match('~^[a-z]{2}-([A-Z]{2})~', (string)($_SERVER['HTTP_ACCEPT_LANGUAGE'] ?? ''), $m)) $c = $m[1]; elseif (preg_match('~^(pl|de|uk|fr|nl|es|it|cs)~i', (string)($_SERVER['HTTP_ACCEPT_LANGUAGE'] ?? ''), $m)) $c = ['pl'=>'PL','de'=>'DE','uk'=>'UA','fr'=>'FR','nl'=>'NL','es'=>'ES','it'=>'IT','cs'=>'CZ'][strtolower($m[1])]; }

$pid = preg_replace('~[^a-z0-9]~', '', (string)($in['i'] ?? '')); $pid = substr($pid, 0, 16);
$allowed = ['pv','sec','scroll','pf','cta','lang','theme','form','brief','faq','filter','end'];
$keys = ['k'=>60,'p'=>80,'r'=>80,'u'=>40,'m'=>40,'cp'=>60,'bl'=>10,'sl'=>5,'th'=>5,'f'=>40];
$lines = ''; $t = time();
foreach (array_slice($in['e'], 0, 40) as $e) {
    if (!is_array($e) || !in_array($e['e'] ?? '', $allowed, true)) continue;
    $row = ['t' => $t, 'v' => $vis, 'i' => $pid, 'e' => $e['e']];
    foreach ($keys as $k => $max) if (isset($e[$k]) && is_scalar($e[$k]) && $e[$k] !== '') $row[$k] = mb_substr(strip_tags((string)$e[$k]), 0, $max);
    foreach (['w','x','tm'] as $k) if (isset($e[$k]) && is_numeric($e[$k])) $row[$k] = (int)$e[$k];
    if ($e['e'] === 'pv') { $row['d'] = $d; $row['b'] = $b; $row['o'] = $o; if ($c) $row['c'] = $c; }
    $lines .= json_encode($row, JSON_UNESCAPED_UNICODE) . "\n";
}
if ($lines !== '') {
    $f = "$dir/" . gmdate('Y-m-d') . '.php';
    if (!is_file($f)) file_put_contents($f, "<?php http_response_code(404); exit; ?>\n", LOCK_EX);
    file_put_contents($f, $lines, FILE_APPEND | LOCK_EX);
}

if (random_int(1, 200) === 1) foreach (glob("$dir/*.php") ?: [] as $old) if (preg_match('~/(\d{4}-\d{2}-\d{2})\.php$~', $old, $m) && strtotime($m[1]) < time() - 400 * 86400) @unlink($old);
foreach (glob("$dir/rl_*") ?: [] as $r) if (filemtime($r) < time() - 7200) @unlink($r);
echo '{"ok":true}';
