<?php

const MAIL_TO        = 'kontakt@sienickiweb.pl';
const MAIL_FROM      = 'kontakt@sienickiweb.pl';
const TURNSTILE_SECRET = '';
const MAX_PER_HOUR   = 5;
const MIN_SECONDS    = 3;

header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');

function out($ok, $error = '', $code = 200) {
    http_response_code($code);
    echo json_encode(['ok' => $ok, 'error' => $error]);
    exit;
}
function field($k, $max) {
    $v = isset($_POST[$k]) ? trim((string)$_POST[$k]) : '';
    $v = str_replace(["\r\n", "\r"], "\n", $v);
    return mb_substr($v, 0, $max);
}
function oneline($s) { return trim(preg_replace('/[\r\n]+/', ' ', $s)); }

if ($_SERVER['REQUEST_METHOD'] !== 'POST') out(false, 'method', 405);

if (field('website', 200) !== '') out(true);

$elapsed = (int)($_POST['elapsed'] ?? 0);
if ($elapsed > 0 && $elapsed < MIN_SECONDS * 1000) out(true);

$ip = $_SERVER['REMOTE_ADDR'] ?? '0.0.0.0';
$rl = sys_get_temp_dir() . '/sw_rl_' . md5($ip);
$hits = array_filter(is_file($rl) ? (json_decode(@file_get_contents($rl), true) ?: []) : [], fn($t) => $t > time() - 3600);
if (count($hits) >= MAX_PER_HOUR) out(false, 'rate', 429);

if (TURNSTILE_SECRET !== '') {
    $token = field('cf-turnstile-response', 4096);
    if ($token === '') out(false, 'captcha', 400);
    $ctx = stream_context_create(['http' => [
        'method' => 'POST',
        'header' => "Content-Type: application/x-www-form-urlencoded\r\n",
        'content' => http_build_query(['secret' => TURNSTILE_SECRET, 'response' => $token, 'remoteip' => $ip]),
        'timeout' => 8,
    ]]);
    $res = json_decode(@file_get_contents('https://challenges.cloudflare.com/turnstile/v0/siteverify', false, $ctx), true);
    if (empty($res['success'])) out(false, 'captcha', 400);
}

$name    = oneline(field('name', 120));
$email   = oneline(field('email', 160));
$phone   = oneline(field('phone', 30));
$company = oneline(field('company', 160));
$budget  = oneline(field('budget', 80));
$brief   = field('brief', 1000);
$message = field('message', 5000);
$lang    = preg_replace('/[^a-z]/', '', field('lang', 5));
$call = null;
if (field('kind', 10) === 'call') {
    $cd = field('call_date', 10); $ct = field('call_time', 5);
    $cch = oneline(field('call_ch', 40)); $ctopic = oneline(field('topic', 300));
    if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $cd) || !checkdate((int)substr($cd, 5, 2), (int)substr($cd, 8, 2), (int)substr($cd, 0, 4))) out(false, 'invalid', 400);
    if (!preg_match('/^([01]?\d|2[0-3]):[0-5]\d$/', $ct)) out(false, 'invalid', 400);
    if (!in_array($cch, ['Telefon', 'WhatsApp', 'Google Meet', 'Microsoft Teams'], true)) $cch = 'Telefon';
    $call = ['date' => $cd, 'time' => $ct, 'ch' => $cch, 'topic' => $ctopic, 'status' => 'pending', 'created' => date('c')];
}

if ($name === '' || !filter_var($email, FILTER_VALIDATE_EMAIL) || mb_strlen($message) < 5) out(false, 'invalid', 400);
if ($phone !== '' && !preg_match('/^[+()\d\s-]{7,20}$/', $phone)) out(false, 'phone', 400);
if (preg_match_all('~https?://~i', $message) > 3) out(true);

$body  = $call ? "Nowa rezerwacja rozmowy ze strony sienickiweb.pl\n\nTermin: {$call['date']} godz. {$call['time']}\nForma: {$call['ch']}\nPotwierdź termin w panelu: https://sienickiweb.pl/admin/#rozmowy\n\n" : "Nowa wiadomość ze strony sienickiweb.pl\n\n";
$body .= "Imię i nazwisko: $name\nE-mail: $email\n";
if ($phone)   $body .= "Telefon: $phone\n";
if ($company) $body .= "Firma / strona: $company\n";
if ($budget)  $body .= "Budżet: $budget\n";
if ($lang)    $body .= "Język strony: $lang\n";
if ($brief)   $body .= "\n--- Brief ---\n$brief\n";
$body .= "\n--- Wiadomość ---\n$message\n\n--\nIP: $ip · " . date('Y-m-d H:i:s');

$subjText = $call ? 'Rezerwacja rozmowy: ' . $call['date'] . ' ' . $call['time'] . ' - ' . $name : 'Zapytanie ze strony – ' . $name;
$subject = '=?UTF-8?B?' . base64_encode($subjText) . '?=';
$ics = '';
if ($call) {
    try {
        $tz = new DateTimeZone('Europe/Warsaw');
        $st = new DateTime($call['date'] . ' ' . $call['time'], $tz);
        $en = (clone $st)->modify('+15 minutes');
        $u = fn($d) => (clone $d)->setTimezone(new DateTimeZone('UTC'))->format('Ymd\THis\Z');
        $esc = fn($t) => str_replace(["\\", ";", ",", "\n"], ["\\\\", "\\;", "\\,", "\\n"], $t);
        $ics = "BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//SienickiWeb//Rozmowy//PL\r\nCALSCALE:GREGORIAN\r\nMETHOD:PUBLISH\r\nBEGIN:VEVENT\r\nUID:" . bin2hex(random_bytes(8)) . "@sienickiweb.pl\r\nDTSTAMP:" . gmdate('Ymd\THis\Z') . "\r\nDTSTART:" . $u($st) . "\r\nDTEND:" . $u($en) . "\r\nSUMMARY:" . $esc('Rozmowa: ' . $name . ' (' . $call['ch'] . ')') . "\r\nDESCRIPTION:" . $esc("Telefon: " . ($phone ?: '-') . "\nE-mail: $email\nTemat: " . ($call['topic'] ?: '-')) . "\r\nSTATUS:TENTATIVE\r\nBEGIN:VALARM\r\nTRIGGER:-PT15M\r\nACTION:DISPLAY\r\nDESCRIPTION:Rozmowa za 15 minut\r\nEND:VALARM\r\nEND:VEVENT\r\nEND:VCALENDAR\r\n";
    } catch (Throwable $e) { $ics = ''; }
}
$headers = [
    'From: SienickiWeb <' . MAIL_FROM . '>',
    'Reply-To: ' . $email,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=UTF-8',
    'Content-Transfer-Encoding: 8bit',
];

$saved = false;
$dir = __DIR__ . '/api/storage';
if (is_dir($dir) && ($lk = @fopen("$dir/.lock", 'c'))) {
    flock($lk, LOCK_EX);
    $store = "$dir/messages.php";
    $raw = is_file($store) ? (string)file_get_contents($store) : '';
    if (strncmp($raw, '<?php', 5) === 0) $raw = substr($raw, strpos($raw, "\n") + 1);
    $list = json_decode($raw, true) ?: [];
    array_unshift($list, ['id' => 'm' . bin2hex(random_bytes(6)), 'date' => date('c'), 'status' => 'new',
        'name' => $name, 'email' => $email, 'phone' => $phone, 'company' => $company, 'budget' => $budget,
        'brief' => $brief, 'message' => $message, 'lang' => $lang] + ($call ? ['call' => $call] : []));
    $list = array_slice($list, 0, 1000);
    $saved = file_put_contents($store, "<?php http_response_code(404); exit; ?>\n" . json_encode($list, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT), LOCK_EX) !== false;
    flock($lk, LOCK_UN); fclose($lk);
}

$sent = false;
if (is_file(__DIR__ . '/api/mail-config.php')) {
    try {
        require_once __DIR__ . '/api/mail-lib.php';
        $m = mailer();
        $m->FromName = 'Formularz SienickiWeb';
        $m->addAddress(MAIL_TO);
        $m->addReplyTo($email, $name);
        $m->Subject = $subjText;
        $m->Body = $body;
        if ($ics !== '') $m->addStringAttachment($ics, 'rozmowa.ics', 'base64', 'text/calendar; charset=utf-8; method=PUBLISH');
        $m->send();
        log_send('form');
        $sent = true;
    } catch (Throwable $e) { error_log('contact.php SMTP: ' . $e->getMessage()); }
}
if (!$sent) $sent = @mail(MAIL_TO, $subject, $body, implode("\r\n", $headers), '-f' . MAIL_FROM);
if (!$sent && !$saved) out(false, 'mail', 500);

$hits[] = time();
@file_put_contents($rl, json_encode(array_values($hits)), LOCK_EX);
out(true);
