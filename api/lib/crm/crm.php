<?php
/**
 * SienickiWeb CRM – kampanie e-mail: dane, silnik wysyłki, SMTP, IMAP, statystyki.
 * Dane: data/crm/db.json (blokada flock na data/crm/lock). Czas w milisekundach (jak w JS).
 */
declare(strict_types=1);
require_once __DIR__ . '/core.php';

const CRM_V = 1;
const CRM_H = 3600000, CRM_D = 86400000;
define('CRM_DIR', HS_DATA . '/crm');

function crm_ms(): int { return (int)floor(microtime(true) * 1000); }
function crm_uid(string $p): string { return $p . substr(bin2hex(random_bytes(6)), 0, 9); }

/* =========================================================== przechowywanie */
function crm_dir(): void { if (!is_dir(CRM_DIR)) @mkdir(CRM_DIR, 0750, true); if (!is_dir(CRM_DIR . '/backups')) @mkdir(CRM_DIR . '/backups', 0750, true); }
/** Transakcja: blokada, wczytanie, zmiana, zapis. $write=false → tylko odczyt (blokada współdzielona). */
function crm_tx(callable $fn, bool $write = true) {
    crm_dir();
    $lk = fopen(CRM_DIR . '/lock', 'c');
    flock($lk, $write ? LOCK_EX : LOCK_SH);
    try {
        $S = crm_load();
        $before = $write ? md5(json_encode($S)) : '';
        $res = $fn($S);
        if ($write && md5(json_encode($S)) !== $before) crm_save($S);
        return $res;
    } finally { flock($lk, LOCK_UN); fclose($lk); }
}
function crm_load(): array {
    $p = CRM_DIR . '/db.json';
    if (is_file($p)) { $j = json_decode((string)file_get_contents($p), true); if (is_array($j)) return $j; }
    $S = crm_seed(); crm_save($S); return $S;
}
function crm_save(array $S): void {
    $p = CRM_DIR . '/db.json';
    $day = CRM_DIR . '/backups/db-' . date('Ymd') . '.json';
    if (is_file($p) && !is_file($day)) { @copy($p, $day); foreach (array_slice(array_reverse(glob(CRM_DIR . '/backups/db-*.json') ?: []), 14) as $old) @unlink($old); }
    $tmp = $p . '.' . bin2hex(random_bytes(3)) . '.tmp';
    file_put_contents($tmp, json_encode($S, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES), LOCK_EX);
    rename($tmp, $p);
}

/* =========================================================== szyfrowanie haseł skrzynek */
function crm_key(): string {
    crm_dir(); $f = CRM_DIR . '/key.bin';
    if (!is_file($f)) { file_put_contents($f, random_bytes(SODIUM_CRYPTO_SECRETBOX_KEYBYTES)); @chmod($f, 0600); }
    return (string)file_get_contents($f);
}
function crm_enc(string $plain): string { $n = random_bytes(SODIUM_CRYPTO_SECRETBOX_NONCEBYTES); return base64_encode($n . sodium_crypto_secretbox($plain, $n, crm_key())); }
function crm_dec(?string $enc): string { if (!$enc) return ''; $r = base64_decode($enc, true); if ($r === false || strlen($r) < 25) return ''; $p = sodium_crypto_secretbox_open(substr($r, 24), substr($r, 0, 24), crm_key()); return $p === false ? '' : $p; }
function crm_sig(string $s): string { return substr(hash_hmac('sha256', $s, crm_key()), 0, 16); }

/* =========================================================== dane startowe */
function crm_seed(): array {
    $now = crm_ms();
    $site = hs_settings(true);
    $sm = $site['mail']['smtp'] ?? [];
    $S = [
        'v' => CRM_V, 'createdAt' => $now,
        'settings' => [
            'brake' => false, 'orgFrom' => '07:00', 'orgTo' => '19:00', 'bounceStop' => 3, 'cooldownDays' => 30, 'maxSteps' => 12,
            'company' => 'SienickiWeb – Patryk Sienicki', 'nip' => '', 'publicBase' => rtrim(mcfg()['base_url'], '/'), 'testEmail' => $site['mail']['to'] ?? 'kontakt@sienickiweb.pl',
            'footer' => [
                'pl' => 'Informacja handlowa. Administratorem danych jest SienickiWeb Patryk Sienicki. Jeśli nie chcesz otrzymywać wiadomości: {{wypis}}',
                'en' => 'Commercial information. Data controller: SienickiWeb Patryk Sienicki. To stop receiving these emails: {{wypis}}',
                'de' => 'Geschäftliche Information. Verantwortlicher: SienickiWeb Patryk Sienicki. Keine weiteren E-Mails: {{wypis}}',
                'nl' => 'Commerciële informatie. Verwerkingsverantwoordelijke: SienickiWeb Patryk Sienicki. Afmelden: {{wypis}}',
                'ru' => 'Коммерческая информация. Оператор данных: SienickiWeb Patryk Sienicki. Отписаться: {{wypis}}'],
            'siteForm' => false, 'siteFormTag' => 'Strona www – formularz'
        ],
        'mailboxes' => [], 'prospects' => [], 'campaigns' => [], 'enrollments' => [], 'messages' => [], 'exclusions' => [], 'templates' => [], 'alerts' => [], 'tasks' => [],
        'meta' => ['inqLast' => 0, 'lastTick' => 0, 'lastImap' => 0, 'tickInfo' => '']
    ];
    if (!empty($sm['host']) && !empty($sm['user'])) {
        $imap = (string)($sm['imap'] ?? preg_replace('~^smtp\.~', 'imap.', (string)$sm['host']));
        $S['mailboxes'][] = ['id' => 'm1', 'email' => strtolower((string)$sm['user']), 'name' => $site['mail']['from_name'] ?: 'SienickiWeb', 'host' => $sm['host'], 'port' => (int)$sm['port'], 'secure' => $sm['secure'] ?: 'tls', 'user' => $sm['user'], 'passEnc' => crm_enc((string)($sm['pass'] ?? '')), 'imap' => $imap, 'imapPort' => (int)($sm['imapPort'] ?? 993), 'daily' => 60, 'hourly' => 12, 'warmup' => ['on' => true, 'week' => 1, 'started' => $now], 'status' => 'ok', 'statusNote' => '', 'breaker' => 'closed', 'paused' => false, 'signature' => "Pozdrawiam\nPatryk Sienicki\nSienickiWeb - strony internetowe\n+48 881 477 952\nsienickiweb.pl", 'lastSync' => null, 'imapUid' => null, 'imapValidity' => null, 'nextAt' => 0, 'fails' => 0];
    }
    $tpl = json_decode((string)@file_get_contents(HS_LIB . '/data/crm-templates.json'), true) ?: [];
    foreach ($tpl as $t) { $t['id'] = crm_uid('t'); $t['createdAt'] = $now; foreach ($t['steps'] as &$st) $st['id'] = crm_uid('s'); unset($st); $S['templates'][] = $t; }
    crm_import_contacts($S);
    return $S;
}

/* =========================================================== kalendarz */
function crm_holidays(int $y): array {
    static $c = [];
    if (isset($c[$y])) return $c[$y];
    $a = $y % 19; $b = intdiv($y, 100); $cc = $y % 100; $d = intdiv($b, 4); $ee = $b % 4; $f = intdiv($b + 8, 25); $g = intdiv($b - $f + 1, 3); $h = (19 * $a + $b - $d - $g + 15) % 30; $i = intdiv($cc, 4); $k = $cc % 4; $l = (32 + 2 * $ee + 2 * $i - $h - $k) % 7; $m = intdiv($a + 11 * $h + 22 * $l, 451); $mo = intdiv($h + $l - 7 * $m + 114, 31); $da = (($h + $l - 7 * $m + 114) % 31) + 1;
    $ea = new DateTimeImmutable(sprintf('%04d-%02d-%02d', $y, $mo, $da));
    $set = [];
    foreach (['01-01', '01-06', '05-01', '05-03', '08-15', '11-01', '11-11', '12-24', '12-25', '12-26'] as $x) $set["$y-$x"] = 1;
    foreach ([0, 1, 49, 60] as $n) $set[$ea->modify("+$n day")->format('Y-m-d')] = 1;
    return $c[$y] = $set;
}
function crm_dt(int $ms, string $tz = 'Europe/Warsaw'): DateTimeImmutable { return (new DateTimeImmutable('@' . intdiv($ms, 1000)))->setTimezone(new DateTimeZone($tz)); }
function crm_workday(int $ms): bool { $d = crm_dt($ms); $w = (int)$d->format('N'); if ($w >= 6) return false; return !isset(crm_holidays((int)$d->format('Y'))[$d->format('Y-m-d')]); }
function crm_add_delay(int $t, int $n, string $unit, bool $business): int {
    if ($unit === 'hours') return $t + $n * CRM_H;
    if (!$business) return $t + $n * CRM_D;
    $x = $t; $left = $n; $g = 0; while ($left > 0 && $g++ < 400) { $x += CRM_D; if (crm_workday($x)) $left--; } return $x;
}
const CRM_TZ = ['PL' => 'Europe/Warsaw', 'DE' => 'Europe/Berlin', 'AT' => 'Europe/Vienna', 'CH' => 'Europe/Zurich', 'NL' => 'Europe/Amsterdam', 'BE' => 'Europe/Brussels', 'GB' => 'Europe/London', 'UK' => 'Europe/London', 'IE' => 'Europe/Dublin', 'FR' => 'Europe/Paris', 'IT' => 'Europe/Rome', 'ES' => 'Europe/Madrid', 'PT' => 'Europe/Lisbon', 'CZ' => 'Europe/Prague', 'SK' => 'Europe/Bratislava', 'HU' => 'Europe/Budapest', 'LT' => 'Europe/Vilnius', 'LV' => 'Europe/Riga', 'EE' => 'Europe/Tallinn', 'FI' => 'Europe/Helsinki', 'SE' => 'Europe/Stockholm', 'NO' => 'Europe/Oslo', 'DK' => 'Europe/Copenhagen', 'UA' => 'Europe/Kyiv', 'RU' => 'Europe/Moscow', 'BY' => 'Europe/Minsk', 'KZ' => 'Asia/Almaty', 'RO' => 'Europe/Bucharest', 'BG' => 'Europe/Sofia', 'GR' => 'Europe/Athens', 'TR' => 'Europe/Istanbul', 'US' => 'America/New_York', 'CA' => 'America/Toronto', 'AU' => 'Australia/Sydney', 'CN' => 'Asia/Shanghai', 'JP' => 'Asia/Tokyo', 'IN' => 'Asia/Kolkata'];
function crm_in_window(array $S, array $c, int $t, ?array $p = null): bool {
    $s = $c['settings'];
    $pl = crm_dt($t); $hmPl = (int)$pl->format('G') * 60 + (int)$pl->format('i');
    $pp = fn($x) => (int)substr($x, 0, 2) * 60 + (int)substr($x, 3, 2);
    if ($hmPl < $pp($S['settings']['orgFrom'] ?? '07:00') || $hmPl >= $pp($S['settings']['orgTo'] ?? '19:00')) return false;
    $tz = 'Europe/Warsaw';
    if (!empty($s['recipientTz']) && $p && isset(CRM_TZ[strtoupper((string)$p['country'])])) $tz = CRM_TZ[strtoupper((string)$p['country'])];
    $d = crm_dt($t, $tz); $wd = (int)$d->format('N');
    if (!in_array($wd, array_map('intval', $s['days']), true)) return false;
    if ($wd <= 5 && !crm_workday($t)) return false;
    $hm = (int)$d->format('G') * 60 + (int)$d->format('i');
    return $hm >= $pp($s['from']) && $hm < $pp($s['to']);
}
function crm_next_window(array $S, array $c, int $t): int { $x = $t; $g = 0; while (!crm_in_window($S, $c, $x) && $g++ < 24 * 4 * 14) $x += 15 * 60000; return $x; }

/* =========================================================== pomocnicze wyszukiwanie */
function &crm_find(array &$list, string $id) { foreach ($list as $k => &$v) if (($v['id'] ?? null) === $id) return $list[$k]; $n = null; return $n; }
function crm_get(array $list, ?string $id): ?array { if ($id === null) return null; foreach ($list as $v) if (($v['id'] ?? null) === $id) return $v; return null; }
function crm_domain(string $em): string { return strtolower(explode('@', $em)[1] ?? ''); }
function crm_excluded(array $S, string $email): ?array {
    $em = strtolower($email); $d = crm_domain($em);
    foreach ($S['exclusions'] as $x) if (($x['active'] ?? true) && (($x['type'] === 'email' && $x['value'] === $em) || ($x['type'] === 'domain' && $x['value'] === $d))) return $x;
    return null;
}
function crm_mb_limits(array $mb): array {
    $daily = (int)$mb['daily']; $hourly = (int)$mb['hourly'];
    if (!empty($mb['warmup']['on'])) { $w = crm_mb_week($mb); $cap = [20, 35, 50, 70, 100][min($w - 1, 4)] ?? $daily; $daily = min($daily, $cap); $hourly = min($hourly, max(3, (int)ceil($daily / 6))); }
    return ['daily' => $daily, 'hourly' => $hourly];
}
function crm_mb_week(array $mb): int { $w = (int)($mb['warmup']['week'] ?? 1); if (!empty($mb['warmup']['started'])) $w = max($w, 1 + intdiv(crm_ms() - (int)$mb['warmup']['started'], 7 * CRM_D)); return max(1, min(5, $w)); }
function crm_mb_usage(array $S, string $mid, int $t): array { $h = 0; $d = 0; foreach ($S['messages'] as $m) if ($m['dir'] === 'out' && ($m['mailbox'] ?? '') === $mid && empty($m['test'])) { if ($t - $m['at'] < CRM_H) $h++; if ($t - $m['at'] < CRM_D) $d++; } return ['h' => $h, 'd' => $d]; }
function crm_mb_public(array $S, array $m): array { unset($m['passEnc']); $m['hasPass'] = true; $m['limits'] = crm_mb_limits($m); $m['usage'] = crm_mb_usage($S, $m['id'], crm_ms()); $m['warmup']['week'] = crm_mb_week($m); return $m; }

/* =========================================================== treść: pola, warianty */
function crm_hash(string $s): int { return crc32($s); }
function crm_greet(array $p, string $lang): string {
    if (empty($p['first'])) return '';
    return match ($lang) { 'pl' => !empty($p['last']) ? 'Dzień dobry Pani/Panie ' . $p['last'] : 'Dzień dobry', 'de' => 'Guten Tag ' . trim($p['first'] . ' ' . ($p['last'] ?? '')), 'nl' => 'Beste ' . $p['first'], 'ru' => 'Здравствуйте, ' . $p['first'], default => 'Hello ' . $p['first'] };
}
function crm_ctx(array $S, array $e, array $p, ?array $mb): array {
    $base = ['imię' => $p['first'] ?? '', 'imie' => $p['first'] ?? '', 'nazwisko' => $p['last'] ?? '', 'stanowisko' => $p['title'] ?? '', 'firma' => $p['company'] ?? '', 'www' => $p['www'] ?? '', 'kraj' => $p['country'] ?? '',
        'zwrot' => ($e['fields']['zwrot'] ?? '') ?: crm_greet($p, $e['lang'] ?? 'pl'), 'nadawca' => $mb ? explode(' – ', (string)$mb['name'])[0] : 'SienickiWeb', 'podpis' => $mb['signature'] ?? '', 'wypis' => crm_unsub_url($S, $e['id'] ?? 'x')];
    return array_merge($base, (array)($p['fields'] ?? []), (array)($e['fields'] ?? []));
}
function crm_render(string $txt, array $ctx, string $seed): string {
    $vi = 0;
    return (string)preg_replace_callback('~\{\{\s*([^}|]+?)\s*(?:\|([^}]*))?\}\}~u', function ($m) use ($ctx, $seed, &$vi) {
        $k = trim($m[1]); $fb = $m[2] ?? null;
        if ($k === 'warianty') { $o = explode('|', (string)$fb); return $o[crm_hash($seed . ($vi++)) % max(1, count($o))] ?? ''; }
        $v = $ctx[$k] ?? null; return ($v !== null && $v !== '') ? (string)$v : ($fb ?? '');
    }, $txt);
}
function crm_missing(string $txt, array $ctx): array {
    $miss = [];
    preg_match_all('~\{\{\s*([^}|]+?)\s*(\|[^}]*)?\}\}~u', $txt, $mm, PREG_SET_ORDER);
    foreach ($mm as $m) { $k = trim($m[1]); if ($k === 'warianty' || !empty($m[2]) || in_array($k, ['podpis', 'nadawca', 'wypis'], true)) continue; if (($ctx[$k] ?? '') === '') $miss[] = $k; }
    return array_values(array_unique($miss));
}
function crm_pick_variant(array $st, array &$e): ?array {
    $on = array_values(array_filter($st['variants'] ?? [], fn($v) => !empty($v['on'])));
    if (!$on) return null;
    $cur = $e['variant'][$st['id']] ?? null;
    foreach ($on as $v) if ($v['key'] === $cur) return $v;
    $v = $on[crm_hash($e['id'] . $st['id']) % count($on)];
    if (!is_array($e['variant'] ?? null)) $e['variant'] = [];
    $e['variant'][$st['id']] = $v['key'];
    return $v;
}
function crm_content(array $v, string $lang, string $def): ?array { $c = $v['content'] ?? []; return $c[$lang] ?? $c[$def] ?? (reset($c) ?: null); }
function crm_unsub_url(array $S, string $eid): string { return rtrim($S['settings']['publicBase'], '/') . '/api/mt.php?crm=w&e=' . rawurlencode($eid) . '&s=' . crm_sig('u' . $eid); }

/* =========================================================== kampanie / odbiorcy */
function crm_default_settings(): array {
    return ['days' => [1, 2, 3, 4, 5], 'from' => '08:00', 'to' => '16:30', 'recipientTz' => true, 'dailyNew' => 30, 'mailboxes' => [], 'stopCompany' => true, 'bounceStop' => 3, 'trackOpens' => false, 'trackClicks' => false, 'unsubscribe' => true, 'plainOnly' => false, 'langs' => ['pl'], 'defaultLang' => 'pl', 'startAt' => null, 'ownerNotify' => true];
}
function crm_new_campaign(string $name, string $kind): array {
    return ['id' => crm_uid('c'), 'name' => $name, 'kind' => $kind, 'status' => 'draft', 'createdAt' => crm_ms(), 'launchedAt' => null, 'updatedAt' => crm_ms(), 'settings' => crm_default_settings(), 'steps' => [], 'workflows' => [], 'owner' => '', 'notes' => ''];
}
function crm_enroll(array &$S, array $c, array $p): ?array {
    foreach ($S['enrollments'] as $x) if ($x['cid'] === $c['id'] && $x['pid'] === $p['id']) return null;
    $e = ['id' => crm_uid('e'), 'cid' => $c['id'], 'pid' => $p['id'], 'status' => 'pending', 'step' => 0, 'nextAt' => null, 'mailbox' => null, 'lang' => in_array($p['lang'], $c['settings']['langs'], true) ? $p['lang'] : $c['settings']['defaultLang'], 'variant' => new stdClass, 'fields' => new stdClass, 'addedAt' => crm_ms(), 'reason' => null, 'lastSentAt' => null];
    $e = json_decode(json_encode($e), true);
    $S['enrollments'][] = $e; return $e;
}
function crm_launch(array &$S, array &$c, int $t): void {
    $c['status'] = 'active'; $c['launchedAt'] = $c['launchedAt'] ?: $t; $c['updatedAt'] = $t; $c['pauseReason'] = null;
    $mbs = $c['settings']['mailboxes'] ?: [$S['mailboxes'][0]['id'] ?? 'm1']; $i = 0;
    foreach ($S['enrollments'] as &$e) if ($e['cid'] === $c['id'] && $e['status'] === 'pending') {
        $e['mailbox'] = $e['mailbox'] ?: $mbs[$i++ % count($mbs)]; $e['status'] = 'queued';
        $e['nextAt'] = (!empty($c['settings']['startAt']) && $c['settings']['startAt'] > $t) ? (int)$c['settings']['startAt'] : $t;
    }
    unset($e);
}
function crm_next_step(array $S, array $c, array $e, int $from): int {
    $st = $c['steps'][$from] ?? null; $to = $from + 1;
    if ($st && !empty($st['cond'])) {
        $yes = false; $k = $st['cond']['kind'];
        foreach ($S['messages'] as $m) if ($m['eid'] === $e['id'] && $m['dir'] === 'out' && ($m['step'] ?? -1) === $from) { if ($k === 'opened' && ($m['opens'] ?? 0) > 0) $yes = true; if ($k === 'clicked' && ($m['clicks'] ?? 0) > 0) $yes = true; }
        if ($k === 'field') { $p = crm_get($S['prospects'], $e['pid']); $f = $st['cond']['field'] ?? ''; $yes = ($p && (($p[$f] ?? '') !== '' || ($p['fields'][$f] ?? '') !== '')) || (($e['fields'][$f] ?? '') !== ''); }
        $tgt = $yes ? $st['cond']['yes'] : $st['cond']['no'];
        if ($tgt === 'end') return -1;
        if ($tgt !== 'next') foreach ($c['steps'] as $i => $s) if ($s['id'] === $tgt) $to = $i;
    }
    while ($to < count($c['steps']) && !empty($c['steps'][$to]['skip'])) $to++;
    return $to < count($c['steps']) ? $to : -1;
}
function crm_advance(array &$S, array $c, array &$e, int $t): void {
    $nx = crm_next_step($S, $c, $e, (int)$e['step']);
    if ($nx < 0) { $e['status'] = 'finished'; $e['nextAt'] = null; $e['finishedAt'] = $t; foreach ($c['workflows'] ?? [] as $w) if (!empty($w['on'])) { $e['wf'] = ['target' => $w['target'], 'at' => crm_add_delay($t, (int)$w['days'], 'days', true)]; break; } return; }
    $st = $c['steps'][$nx]; $e['step'] = $nx; $e['status'] = 'active';
    $e['nextAt'] = crm_add_delay($t, (int)$st['delay']['n'], $st['delay']['unit'], !empty($st['delay']['business']));
}
function crm_qualify(array $S, array $e, array $p): ?string {
    $x = crm_excluded($S, $p['email']); if ($x) return $x['reason'] === 'unsub' ? 'unsub' : 'excluded';
    foreach ($S['enrollments'] as $o) if ($o['pid'] === $e['pid'] && $o['id'] !== $e['id'] && $o['status'] === 'replied') return 'replied_before';
    return null;
}

/* =========================================================== budowa i wysyłka wiadomości */
const CRM_QUOTE = ['pl' => 'W dniu %s %s napisał(a):', 'en' => 'On %s %s wrote:', 'de' => 'Am %s schrieb %s:', 'nl' => 'Op %s schreef %s:', 'ru' => '%s %s написал(а):'];
function crm_html(string $text, array $opts): string {
    $h = htmlspecialchars($text, ENT_QUOTES, 'UTF-8');
    $h = preg_replace_callback('~https?://[^\s<]+[^\s<.,;:!?)\]]~u', function ($m) use ($opts) {
        $url = html_entity_decode($m[0], ENT_QUOTES, 'UTF-8'); $href = $url;
        if (!empty($opts['click']) && !str_contains($url, 'crm=w&')) $href = $opts['base'] . '/api/mt.php?crm=r&m=' . rawurlencode($opts['mid']) . '&u=' . rawurlencode($url) . '&s=' . crm_sig('r' . $opts['mid'] . $url);
        return '<a href="' . htmlspecialchars($href, ENT_QUOTES) . '" style="color:#3d7a1c">' . $m[0] . '</a>';
    }, $h);
    $h = nl2br($h, false);
    $h = preg_replace('~(^|<br>)(&gt;[^<]*)~', '$1<span style="color:#777">$2</span>', $h);
    $px = !empty($opts['open']) ? '<img src="' . htmlspecialchars($opts['base'] . '/api/mt.php?crm=t&m=' . rawurlencode($opts['mid']) . '&s=' . crm_sig('o' . $opts['mid'])) . '" width="1" height="1" alt="" style="border:0">' : '';
    return '<!doctype html><html><body style="font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.55;color:#1d2414">' . $h . $px . '</body></html>';
}
function crm_smtp(array $mb, string $to, string $subject, string $text, ?string $html, array $extra, string $msgId): array {
    $pass = crm_dec($mb['passEnc'] ?? '');
    $secure = $mb['secure'] ?? 'tls'; $port = (int)($mb['port'] ?: 587);
    $remote = ($secure === 'ssl' ? 'ssl://' : 'tcp://') . $mb['host'] . ':' . $port;
    $fp = @stream_socket_client($remote, $errno, $errstr, 15, STREAM_CLIENT_CONNECT, stream_context_create(['ssl' => ['verify_peer' => true, 'verify_peer_name' => true]]));
    if (!$fp) return ['ok' => false, 'perm' => false, 'err' => "Brak połączenia z {$mb['host']}:$port ($errstr)"];
    stream_set_timeout($fp, 25);
    $read = function () use ($fp) { $d = ''; while (($l = fgets($fp, 1024)) !== false) { $d .= $l; if (isset($l[3]) && $l[3] === ' ') break; } return $d; };
    $cmd = function (string $c, array $ok) use ($fp, $read) { if ($c !== '') fwrite($fp, $c . "\r\n"); $r = $read(); $code = (int)substr($r, 0, 3); if (!in_array($code, $ok, true)) throw new RuntimeException(trim($r) ?: 'brak odpowiedzi', $code); return $r; };
    $stage = 'connect';
    try {
        $cmd('', [220]); $ehlo = 'EHLO ' . (crm_domain($mb['email']) ?: 'localhost');
        $cmd($ehlo, [250]);
        if ($secure === 'tls') { $cmd('STARTTLS', [220]); if (!stream_socket_enable_crypto($fp, true, STREAM_CRYPTO_METHOD_TLS_CLIENT | STREAM_CRYPTO_METHOD_TLSv1_2_CLIENT | STREAM_CRYPTO_METHOD_TLSv1_3_CLIENT)) throw new RuntimeException('STARTTLS nieudane'); $cmd($ehlo, [250]); }
        $stage = 'auth';
        if (!empty($mb['user'])) { $cmd('AUTH LOGIN', [334]); $cmd(base64_encode($mb['user']), [334]); $cmd(base64_encode($pass), [235]); }
        if ($to === '') { $cmd('QUIT', [221]); fclose($fp); return ['ok' => true]; }
        $stage = 'from'; $cmd('MAIL FROM:<' . $mb['email'] . '>', [250]);
        $stage = 'rcpt'; $cmd('RCPT TO:<' . $to . '>', [250, 251]);
        $stage = 'data'; $cmd('DATA', [354]);
        $enc = fn($v) => preg_match('/[^\x20-\x7e]/', $v) ? '=?UTF-8?B?' . base64_encode($v) . '?=' : $v;
        $hdr = ['Date: ' . date('r'), 'From: ' . $enc((string)$mb['name']) . ' <' . $mb['email'] . '>', 'To: <' . $to . '>', 'Subject: ' . $enc($subject), 'Message-ID: ' . $msgId, 'MIME-Version: 1.0'];
        foreach ($extra as $k => $v) if ($v !== null && $v !== '') $hdr[] = "$k: $v";
        if ($html === null) { $hdr[] = 'Content-Type: text/plain; charset=UTF-8'; $hdr[] = 'Content-Transfer-Encoding: base64'; $body = chunk_split(base64_encode($text)); }
        else { $b = 'b' . bin2hex(random_bytes(8)); $hdr[] = "Content-Type: multipart/alternative; boundary=\"$b\""; $body = "--$b\r\nContent-Type: text/plain; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n" . chunk_split(base64_encode($text)) . "--$b\r\nContent-Type: text/html; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n" . chunk_split(base64_encode($html)) . "--$b--\r\n"; }
        $msg = implode("\r\n", $hdr) . "\r\n\r\n" . $body;
        $msg = preg_replace('~^\.~m', '..', $msg);
        $cmd($msg . "\r\n.", [250]);
        $cmd('QUIT', [221]); fclose($fp);
        return ['ok' => true];
    } catch (Throwable $ex) {
        @fclose($fp); $code = (int)$ex->getCode();
        return ['ok' => false, 'perm' => $stage === 'rcpt' && $code >= 500 && $code < 600, 'auth' => $stage === 'auth', 'err' => "SMTP ($stage): " . $ex->getMessage()];
    }
}
function crm_mid(array $mb, string $id): string { return '<swcrm.' . $id . '.' . bin2hex(random_bytes(4)) . '@' . (crm_domain($mb['email']) ?: 'sienickiweb.pl') . '>'; }

/** Wysyła bieżący krok odbiorcy. Zwraca true gdy wiadomość wyszła. */
function crm_send_step(array &$S, array $c, array &$e, array $p, int $t): bool {
    $st = $c['steps'][$e['step']] ?? null; if (!$st) return false;
    $mbi = null; foreach ($S['mailboxes'] as $k => $m) if ($m['id'] === $e['mailbox']) $mbi = $k;
    if ($mbi === null) { $e['status'] = 'check'; $e['reason'] = 'no_mailbox'; $e['nextAt'] = null; return false; }
    $mb = $S['mailboxes'][$mbi];
    if ($st['type'] === 'task') {
        $S['tasks'][] = ['id' => crm_uid('k'), 'cid' => $c['id'], 'eid' => $e['id'], 'pid' => $p['id'], 'title' => crm_render((string)$st['title'], crm_ctx($S, $e, $p, $mb), $e['id']), 'desc' => $st['desc'] ?? '', 'at' => $t, 'done' => null];
        $e['status'] = 'waiting_task'; $e['lastSentAt'] = $t; $e['nextAt'] = null; return false;
    }
    $v = crm_pick_variant($st, $e); $ct = $v ? crm_content($v, $e['lang'], $c['settings']['defaultLang']) : null;
    if (!$ct || trim((string)$ct['body']) === '') { $e['status'] = 'check'; $e['reason'] = 'no_content'; $e['nextAt'] = null; return false; }
    $ctx = crm_ctx($S, $e, $p, $mb);
    $prev = array_values(array_filter($S['messages'], fn($m) => $m['eid'] === $e['id'] && $m['dir'] === 'out' && empty($m['test'])));
    usort($prev, fn($a, $b) => $a['at'] <=> $b['at']);
    $same = ($st['thread'] ?? 'new') === 'same' && $prev;
    $subject = $same ? 'Re: ' . preg_replace('~^Re:\s*~i', '', $prev[0]['subject']) : crm_render((string)$ct['subject'], $ctx, $e['id']);
    $body = crm_render((string)$ct['body'], $ctx, $e['id']);
    if ($same && !empty($st['quote'])) { $last = end($prev); $q = sprintf(CRM_QUOTE[$e['lang']] ?? CRM_QUOTE['en'], crm_dt($last['at'])->format('d.m.Y H:i'), $mb['email']); $body .= "\n\n" . $q . "\n" . implode("\n", array_map(fn($l) => '> ' . $l, explode("\n", $last['body']))); }
    $foot = '';
    if ($c['kind'] === 'commercial' || !empty($c['settings']['unsubscribe'])) $foot = crm_render((string)($S['settings']['footer'][$e['lang']] ?? $S['settings']['footer']['en'] ?? ''), $ctx, 'f');
    $mid = crm_uid('g'); $msgId = crm_mid($mb, $mid);
    $text = $body . ($foot ? "\n\n--\n" . $foot : '');
    $base = rtrim($S['settings']['publicBase'], '/');
    $html = !empty($c['settings']['plainOnly']) ? null : crm_html($text, ['base' => $base, 'mid' => $mid, 'click' => !empty($c['settings']['trackClicks']), 'open' => !empty($c['settings']['trackOpens'])]);
    $extra = ['List-Unsubscribe' => '<' . crm_unsub_url($S, $e['id']) . '>', 'List-Unsubscribe-Post' => 'List-Unsubscribe=One-Click', 'X-HS-Campaign' => $c['id']];
    if ($same) { $refs = implode(' ', array_map(fn($m) => $m['msgId'], array_filter($prev, fn($m) => !empty($m['msgId'])))); $extra['In-Reply-To'] = end($prev)['msgId'] ?? ''; $extra['References'] = $refs; }
    $r = crm_smtp($mb, $p['email'], $subject, $text, $html, $extra, $msgId);
    $S['mailboxes'][$mbi]['nextAt'] = $t + random_int(120, 360) * 1000;
    if (!$r['ok']) {
        if ($r['perm']) { $e['status'] = 'bounced'; $e['nextAt'] = null; crm_add_exclusion($S, 'email', $p['email'], 'bounce', $r['err'], true); $S['messages'][] = ['id' => crm_uid('g'), 'cid' => $c['id'], 'eid' => $e['id'], 'pid' => $p['id'], 'dir' => 'in', 'cls' => 'bounce', 'at' => $t, 'from' => 'smtp', 'to' => $mb['email'], 'subject' => 'Adres odrzucony przy wysyłce', 'body' => $r['err'], 'handled' => true, 'step' => $e['step']]; return false; }
        $S['mailboxes'][$mbi]['fails'] = ($S['mailboxes'][$mbi]['fails'] ?? 0) + 1; $S['mailboxes'][$mbi]['statusNote'] = $r['err'];
        if (!empty($r['auth']) || $S['mailboxes'][$mbi]['fails'] >= 5) { $S['mailboxes'][$mbi]['breaker'] = 'open'; $S['mailboxes'][$mbi]['status'] = 'error'; crm_alert($S, 'bad', 'Bezpiecznik skrzynki ' . $mb['email'] . ' zatrzymał wysyłkę: ' . $r['err'], null); }
        $e['nextAt'] = $t + 20 * 60000; return false;
    }
    $S['mailboxes'][$mbi]['fails'] = 0; if ($S['mailboxes'][$mbi]['status'] === 'error') { $S['mailboxes'][$mbi]['status'] = 'ok'; $S['mailboxes'][$mbi]['statusNote'] = ''; }
    $S['messages'][] = ['id' => $mid, 'msgId' => $msgId, 'cid' => $c['id'], 'eid' => $e['id'], 'pid' => $p['id'], 'step' => $e['step'], 'variant' => $v['key'], 'dir' => 'out', 'at' => $t, 'mailbox' => $mb['id'], 'from' => $mb['email'], 'to' => $p['email'], 'subject' => $subject, 'body' => $body, 'lang' => $e['lang'], 'opens' => 0, 'clicks' => 0, 'status' => 'sent'];
    $e['lastSentAt'] = $t; $e['status'] = 'active';
    return true;
}
function crm_add_exclusion(array &$S, string $type, string $value, string $reason, string $note, bool $auto): void {
    $value = strtolower(trim($value)); if ($value === '') return;
    foreach ($S['exclusions'] as $x) if ($x['value'] === $value && ($x['active'] ?? true)) return;
    $S['exclusions'][] = ['id' => crm_uid('x'), 'type' => $type, 'value' => $value, 'reason' => $reason, 'note' => mb_substr($note, 0, 300), 'at' => crm_ms(), 'auto' => $auto];
}
function crm_alert(array &$S, string $sev, string $text, ?string $cid): void { $S['alerts'][] = ['id' => crm_uid('a'), 'sev' => $sev, 'text' => $text, 'cid' => $cid, 'at' => crm_ms(), 'ack' => false]; if (count($S['alerts']) > 200) $S['alerts'] = array_slice($S['alerts'], -200); }
function crm_check_bounce_rate(array &$S, string $cid): void {
    $sent = []; foreach ($S['messages'] as $m) if ($m['cid'] === $cid && $m['dir'] === 'out' && empty($m['test'])) $sent[$m['eid']] = 1;
    $b = 0; foreach ($S['enrollments'] as $e) if ($e['cid'] === $cid && $e['status'] === 'bounced') $b++;
    foreach ($S['campaigns'] as &$c) if ($c['id'] === $cid) { if (count($sent) >= 30 && $b / count($sent) * 100 > (float)($c['settings']['bounceStop'] ?: 3) && $c['status'] === 'active') { $c['status'] = 'paused'; $c['pausedAt'] = crm_ms(); $c['pauseReason'] = 'bounces'; crm_alert($S, 'warn', 'Kampania „' . $c['name'] . '” zatrzymana automatycznie – za dużo odbić (' . round($b / count($sent) * 100, 1) . '%).', $cid); } }
    unset($c);
}

/* =========================================================== silnik (cron co minutę) */
function crm_tick(array &$S, int $budgetSec = 40): string {
    $t0 = microtime(true); $now = crm_ms(); $sent = 0; $log = [];
    $S['meta']['lastTick'] = $now;
    // przepływy
    foreach ($S['enrollments'] as &$e) if (!empty($e['wf']) && $e['wf']['at'] <= $now) {
        $tg = crm_get($S['campaigns'], $e['wf']['target']); $p = crm_get($S['prospects'], $e['pid']); $wf = $e['wf']; unset($e['wf']);
        if ($tg && $p && !in_array($tg['status'], ['stopped', 'finished'], true)) { $ne = crm_enroll($S, $tg, $p); if ($ne && $tg['status'] !== 'draft') { $i = count($S['enrollments']) - 1; $S['enrollments'][$i]['status'] = 'queued'; $S['enrollments'][$i]['nextAt'] = $now; $S['enrollments'][$i]['mailbox'] = $tg['settings']['mailboxes'][0] ?? null; } }
    }
    unset($e);
    if (!empty($S['settings']['brake'])) return 'hamulec';
    $byPid = []; foreach ($S['prospects'] as $p) $byPid[$p['id']] = $p;
    foreach ($S['campaigns'] as $ci => $c) {
        if ($c['status'] !== 'active') continue;
        $due = []; foreach ($S['enrollments'] as $ei => $e) if ($e['cid'] === $c['id'] && in_array($e['status'], ['queued', 'active'], true) && $e['nextAt'] !== null && $e['nextAt'] <= $now) $due[] = $ei;
        usort($due, fn($a, $b) => $S['enrollments'][$a]['nextAt'] <=> $S['enrollments'][$b]['nextAt']);
        $dayStart = crm_dt($now)->setTime(0, 0)->getTimestamp() * 1000; $fresh = 0; foreach ($S['enrollments'] as $e) if ($e['cid'] === $c['id'] && ($e['activatedAt'] ?? 0) >= $dayStart) $fresh++;
        $usedMb = [];
        foreach ($due as $ei) {
            if (microtime(true) - $t0 > $budgetSec) break 2;
            $e = &$S['enrollments'][$ei];
            $mbi = null; foreach ($S['mailboxes'] as $k => $m) if ($m['id'] === $e['mailbox']) $mbi = $k;
            if ($mbi === null) { $e['status'] = 'check'; $e['reason'] = 'no_mailbox'; $e['nextAt'] = null; unset($e); continue; }
            $mb = $S['mailboxes'][$mbi];
            if (!empty($mb['paused']) || $mb['breaker'] === 'open' || isset($usedMb[$mb['id']]) || ($mb['nextAt'] ?? 0) > $now) { unset($e); continue; }
            $lim = crm_mb_limits($mb); $u = crm_mb_usage($S, $mb['id'], $now);
            if ($u['h'] >= $lim['hourly'] || $u['d'] >= $lim['daily']) { unset($e); continue; }
            $p = $byPid[$e['pid']] ?? null; if (!$p) { $e['status'] = 'stopped'; $e['reason'] = 'deleted'; unset($e); continue; }
            if (!crm_in_window($S, $c, $now, $p)) { unset($e); continue; }
            $isNew = $e['status'] === 'queued';
            if ($isNew && $fresh >= (int)$c['settings']['dailyNew']) { unset($e); continue; }
            if ($isNew) { $q = crm_qualify($S, $e, $p); if ($q) { $e['status'] = $q === 'unsub' ? 'unsub' : 'check'; $e['reason'] = $q; $e['nextAt'] = null; unset($e); continue; } }
            $st = $c['steps'][$e['step']] ?? null;
            if ($st && $st['type'] === 'email') { $v = crm_pick_variant($st, $e); $ct = $v ? crm_content($v, $e['lang'], $c['settings']['defaultLang']) : null; if ($ct) { $miss = crm_missing($ct['subject'] . ' ' . $ct['body'], crm_ctx($S, $e, $p, $mb)); if ($miss) { $e['status'] = 'check'; $e['reason'] = 'missing:' . implode(',', $miss); $e['nextAt'] = null; unset($e); continue; } } }
            if ($isNew) { $e['activatedAt'] = $now; $fresh++; }
            $usedMb[$mb['id']] = 1;
            $ok = crm_send_step($S, $c, $e, $p, $now);
            if ($ok) { $sent++; crm_advance($S, $c, $e, $now); $log[] = $p['email']; }
            unset($e);
        }
        $left = 0; $any = false; foreach ($S['enrollments'] as $e) if ($e['cid'] === $c['id']) { $any = true; if (in_array($e['status'], ['queued', 'active', 'pending', 'waiting_task', 'paused'], true)) $left++; }
        if ($any && !$left) { $S['campaigns'][$ci]['status'] = 'finished'; $S['campaigns'][$ci]['finishedAt'] = $now; }
    }
    if (count($S['messages']) > 20000) $S['messages'] = array_slice($S['messages'], -20000);
    return 'wysłano ' . $sent . ($log ? ': ' . implode(', ', array_slice($log, 0, 5)) : '');
}

/* =========================================================== IMAP (bez rozszerzenia php-imap) */
final class CrmImap {
    private $fp; private int $n = 0;
    public function __construct(string $host, int $port, string $user, string $pass) {
        $this->fp = @stream_socket_client("ssl://$host:$port", $no, $err, 15, STREAM_CLIENT_CONNECT, stream_context_create(['ssl' => ['verify_peer' => true, 'verify_peer_name' => true]]));
        if (!$this->fp) throw new RuntimeException("IMAP: brak połączenia z $host:$port ($err)");
        stream_set_timeout($this->fp, 25);
        fgets($this->fp, 4096);
        $q = fn($s) => '"' . addcslashes($s, '"\\') . '"';
        $this->cmd('LOGIN ' . $q($user) . ' ' . $q($pass));
    }
    public function cmd(string $c): string {
        $tag = 'A' . (++$this->n); fwrite($this->fp, "$tag $c\r\n"); $out = '';
        while (true) {
            $l = fgets($this->fp, 65536); if ($l === false) throw new RuntimeException('IMAP: zerwane połączenie');
            if (preg_match('~\{(\d+)\}\r\n$~', $l, $m)) { $out .= $l; $need = (int)$m[1]; $buf = ''; while (strlen($buf) < $need) { $chunk = fread($this->fp, min(65536, $need - strlen($buf))); if ($chunk === false || $chunk === '') break; $buf .= $chunk; } $out .= $buf; continue; }
            if (str_starts_with($l, "$tag ")) { if (!preg_match("~^$tag OK~", $l)) throw new RuntimeException('IMAP: ' . trim(substr($l, strlen($tag) + 1))); return $out; }
            $out .= $l;
        }
    }
    public function close(): void { try { $this->cmd('LOGOUT'); } catch (Throwable $e) { } @fclose($this->fp); }
}
function crm_mime_hdr(string $raw): array {
    $raw = preg_replace("~\r?\n[ \t]+~", ' ', $raw); $h = [];
    foreach (preg_split("~\r?\n~", $raw) as $l) if (preg_match('~^([A-Za-z0-9-]+):\s*(.*)$~', $l, $m)) { $k = strtolower($m[1]); $h[$k] = isset($h[$k]) ? $h[$k] . "\n" . $m[2] : $m[2]; }
    return $h;
}
function crm_dec_hdr(string $v): string { $d = @iconv_mime_decode($v, ICONV_MIME_DECODE_CONTINUE_ON_ERROR, 'UTF-8'); return $d !== false ? $d : $v; }
function crm_part_text(string $raw, bool &$isReport): string {
    $parts = preg_split("~\r?\n\r?\n~", $raw, 2); $h = crm_mime_hdr($parts[0]); $body = $parts[1] ?? '';
    $ct = strtolower($h['content-type'] ?? 'text/plain');
    if (str_contains($ct, 'multipart/report') || str_contains($ct, 'message/delivery-status')) $isReport = true;
    if (str_starts_with($ct, 'multipart/') && preg_match('~boundary="?([^";]+)"?~i', $h['content-type'], $m)) {
        $plain = ''; $html = '';
        foreach (explode('--' . $m[1], $body) as $sub) { $sub = ltrim($sub, "\r\n"); if ($sub === '' || str_starts_with($sub, '--')) continue; $sh = crm_mime_hdr(preg_split("~\r?\n\r?\n~", $sub, 2)[0]); $sct = strtolower($sh['content-type'] ?? 'text/plain'); $txt = crm_part_text($sub, $isReport); if (str_starts_with($sct, 'text/html')) $html = $html ?: $txt; elseif ($txt !== '' && !$plain) $plain = $txt; if (str_contains($sct, 'delivery-status')) $plain .= "\n" . $txt; }
        return $plain !== '' ? $plain : $html;
    }
    $te = strtolower(trim($h['content-transfer-encoding'] ?? ''));
    if ($te === 'base64') $body = (string)base64_decode(preg_replace('~\s+~', '', $body)); elseif ($te === 'quoted-printable') $body = quoted_printable_decode($body);
    if (preg_match('~charset="?([^";\s]+)~i', $ct, $m) && strtolower($m[1]) !== 'utf-8') { $c = @mb_convert_encoding($body, 'UTF-8', $m[1]); if ($c !== false) $body = $c; }
    if (str_starts_with($ct, 'text/html')) $body = html_entity_decode(strip_tags(preg_replace(['~<(br|/p|/div|/tr)[^>]*>~i', '~<(style|script)[^>]*>.*?</\1>~is'], ["\n", ''], $body)), ENT_QUOTES, 'UTF-8');
    return trim((string)$body);
}
function crm_strip_quote(string $t): string {
    $lines = preg_split("~\r?\n~", $t); $out = [];
    foreach ($lines as $l) {
        if (preg_match('~^\s*>~', $l)) break;
        if (preg_match('~^\s*(On .+wrote:|W dniu .+napisał|Am .+schrieb|Op .+schreef|-----\s*(Original|Ursprüngliche|Oryginalna)|From:\s|Od:\s|Von:\s|Van:\s|________________)~iu', $l)) break;
        $out[] = $l;
    }
    return trim(mb_substr(implode("\n", $out), 0, 4000));
}
function crm_guess_interest(string $t): ?int {
    $t = mb_strtolower($t);
    if (preg_match('~(nie jeste[śs]my zainteres|nie interesuje|prosz[ęe] nie pisa|usu[ńn] (nas|mnie)|kein interesse|nicht interessiert|nehmen sie uns|not interested|no thanks|no, thank|remove (us|me)|unsubscribe|geen interesse|не интерес|не пишите)~u', $t)) return 1;
    if (preg_match('~(cennik|ofert|pr[óo]bk|ile kosztuj|zainteresowan|preisliste|angebot|muster|interessiert|price ?list|prices|quote|samples|interested|prijslijst|offerte|monsters|прайс|цен|образц)~u', $t)) return 3;
    if (preg_match('~(p[óo][źz]niej|w przysz[łl]ym|na razie nie|sp[äa]ter|n[äa]chstes jahr|derzeit kein|later|next year|not right now|in q[1-4]|volgend jaar|позже|в следующем)~u', $t)) return 2;
    return null;
}
/** Synchronizacja skrzynek – nowe wiadomości w INBOX. */
function crm_imap_sync(array &$S, int $max = 40): array {
    $rep = [];
    foreach ($S['mailboxes'] as $mi => $mb) {
        if (empty($mb['imap'])) continue;
        try {
            $im = new CrmImap($mb['imap'], (int)($mb['imapPort'] ?: 993), $mb['user'], crm_dec($mb['passEnc'] ?? ''));
            $r = $im->cmd('SELECT INBOX');
            preg_match('~UIDVALIDITY (\d+)~', $r, $v); preg_match('~UIDNEXT (\d+)~', $r, $nx);
            $val = (int)($v[1] ?? 0); $next = (int)($nx[1] ?? 0);
            if ($mb['imapUid'] === null || (int)$mb['imapValidity'] !== $val) { $S['mailboxes'][$mi]['imapUid'] = max(0, $next - 1); $S['mailboxes'][$mi]['imapValidity'] = $val; $S['mailboxes'][$mi]['lastSync'] = crm_ms(); $im->close(); $rep[] = $mb['email'] . ': start'; continue; }
            $last = (int)$mb['imapUid'];
            $r = $im->cmd('UID SEARCH UID ' . ($last + 1) . ':*');
            preg_match('~\* SEARCH([\d ]*)~', $r, $m); $uids = array_values(array_filter(array_map('intval', preg_split('~\s+~', trim($m[1] ?? ''))), fn($u) => $u > $last));
            sort($uids); $uids = array_slice($uids, 0, $max); $n = 0;
            foreach ($uids as $uid) {
                $raw = $im->cmd("UID FETCH $uid (BODY.PEEK[]<0.120000>)");
                $p = strpos($raw, "}\r\n"); $msg = $p !== false ? substr($raw, $p + 3) : $raw;
                crm_ingest($S, $mb, $msg); $S['mailboxes'][$mi]['imapUid'] = $uid; $n++;
            }
            $im->close();
            $S['mailboxes'][$mi]['lastSync'] = crm_ms(); if (($S['mailboxes'][$mi]['imapErr'] ?? '') !== '') $S['mailboxes'][$mi]['imapErr'] = '';
            $rep[] = $mb['email'] . ": $n nowych";
        } catch (Throwable $ex) { $S['mailboxes'][$mi]['imapErr'] = $ex->getMessage(); $rep[] = $mb['email'] . ': ' . $ex->getMessage(); }
    }
    $S['meta']['lastImap'] = crm_ms();
    return $rep;
}
function crm_ingest(array &$S, array $mb, string $raw): void {
    $hp = preg_split("~\r?\n\r?\n~", $raw, 2); $h = crm_mime_hdr($hp[0]);
    $from = strtolower(preg_match('~<([^>]+)>~', $h['from'] ?? '', $m) ? $m[1] : trim($h['from'] ?? ''));
    $subj = crm_dec_hdr($h['subject'] ?? '');
    $isReport = false; $text = crm_part_text($raw, $isReport);
    $refs = ($h['in-reply-to'] ?? '') . ' ' . ($h['references'] ?? '');
    preg_match_all('~<([^>]+)>~', $refs, $rm); $ids = array_map(fn($x) => '<' . $x . '>', $rm[1]);
    $orig = null; if ($ids) foreach ($S['messages'] as $m2) if ($m2['dir'] === 'out' && !empty($m2['msgId']) && in_array($m2['msgId'], $ids, true)) { $orig = $m2; }
    $isBounce = $isReport || preg_match('~^(mailer-daemon|postmaster)@~', $from) || preg_match('~(undeliver|delivery status|returned mail|failure notice|niedostarcz|unzustellbar|nicht zugestellt)~i', $subj);
    if ($isBounce) {
        $bad = null;
        if (preg_match('~(?:Final|Original)-Recipient:\s*rfc822;\s*<?([^\s>]+@[^\s>]+)~i', $raw, $m)) $bad = strtolower($m[1]);
        if (!$bad && $orig) $bad = strtolower($orig['to']);
        if (!$bad) { preg_match_all('~[\w.+-]+@[\w-]+(?:\.[\w-]+)+~', $text, $em); foreach ($em[0] as $x) { $x = strtolower($x); if ($x !== strtolower($mb['email']) && !str_starts_with($x, 'mailer-daemon') && !str_starts_with($x, 'postmaster')) { foreach ($S['prospects'] as $pp) if (strtolower($pp['email']) === $x) { $bad = $x; break 2; } } } }
        if (!$bad) return;
        $temp = preg_match('~(4\.\d\.\d|mailbox full|quota|over quota|tempor)~i', $text) && !preg_match('~5\.\d\.\d~', $text);
        foreach ($S['enrollments'] as &$e) { $p = crm_get($S['prospects'], $e['pid']); if (!$p || strtolower($p['email']) !== $bad || $e['mailbox'] !== $mb['id']) continue; if (in_array($e['status'], ['replied', 'unsub', 'bounced', 'stopped'], true)) continue;
            $S['messages'][] = ['id' => crm_uid('g'), 'cid' => $e['cid'], 'eid' => $e['id'], 'pid' => $e['pid'], 'dir' => 'in', 'cls' => 'bounce', 'at' => crm_ms(), 'from' => $from, 'to' => $mb['email'], 'subject' => $subj, 'body' => mb_substr($text, 0, 1500), 'handled' => true, 'step' => $e['step'], 'temp' => $temp];
            if (!$temp) { $e['status'] = 'bounced'; $e['nextAt'] = null; crm_add_exclusion($S, 'email', $bad, 'bounce', mb_substr(preg_replace('~\s+~', ' ', $text), 0, 160), true); crm_check_bounce_rate($S, $e['cid']); }
        }
        unset($e); return;
    }
    // dopasuj odbiorcę
    $ei = null;
    if ($orig) foreach ($S['enrollments'] as $k => $e) if ($e['id'] === $orig['eid']) $ei = $k;
    if ($ei === null) { foreach ($S['enrollments'] as $k => $e) { if ($e['mailbox'] !== $mb['id'] || !$e['lastSentAt']) continue; $p = crm_get($S['prospects'], $e['pid']); if ($p && strtolower($p['email']) === $from) $ei = $k; } }
    if ($ei === null) return; // zwykła poczta, nie z kampanii
    $e = &$S['enrollments'][$ei]; $c = crm_get($S['campaigns'], $e['cid']); $p = crm_get($S['prospects'], $e['pid']) ?: ['company' => '', 'email' => $from, 'id' => $e['pid']];
    $auto = preg_match('~auto-(replied|generated)~i', $h['auto-submitted'] ?? '') || isset($h['x-autoreply']) || isset($h['x-autorespond']) || preg_match('~auto_reply|auto-reply~i', $h['precedence'] ?? '') || preg_match('~(automatic reply|auto(matische)? ?(antwort|reply)|out of (the )?office|abwesen|urlop|nieobecn|autoodpowied|afwezig|автоответ|отпуск)~iu', $subj);
    $body = $auto ? mb_substr($text, 0, 1500) : crm_strip_quote($text);
    if ($auto) {
        $back = crm_ms() + 5 * CRM_D;
        $S['messages'][] = ['id' => crm_uid('g'), 'cid' => $e['cid'], 'eid' => $e['id'], 'pid' => $e['pid'], 'dir' => 'in', 'cls' => 'auto', 'at' => crm_ms(), 'from' => $from, 'to' => $mb['email'], 'subject' => $subj, 'body' => $body, 'handled' => true, 'step' => $e['step'], 'oooUntil' => $back];
        if (!empty($e['nextAt']) && $e['nextAt'] < $back) $e['nextAt'] = $back;
        unset($e); return;
    }
    $mid = crm_uid('g');
    $S['messages'][] = ['id' => $mid, 'cid' => $e['cid'], 'eid' => $e['id'], 'pid' => $e['pid'], 'dir' => 'in', 'cls' => 'reply', 'at' => crm_ms(), 'from' => $from, 'to' => $mb['email'], 'subject' => $subj, 'body' => $body, 'msgIdIn' => trim($h['message-id'] ?? ''), 'handled' => false, 'interest' => null, 'aiGuess' => crm_guess_interest($body), 'step' => $e['step'], 'read' => false];
    if (!in_array($e['status'], ['bounced', 'unsub'], true)) { $e['status'] = 'replied'; $e['nextAt'] = null; $e['repliedAt'] = crm_ms(); }
    $eid = $e['id']; unset($e);
    if ($c && !empty($c['settings']['stopCompany'])) { $dom = crm_domain($p['email']); if (!preg_match('~^(gmail|googlemail|outlook|hotmail|yahoo|wp|o2|onet|interia|gmx|web|t-online|icloud|mail)\.~', $dom)) foreach ($S['enrollments'] as &$o) { if ($o['cid'] !== $c['id'] || $o['id'] === $eid || !in_array($o['status'], ['queued', 'active', 'waiting_task'], true)) continue; $op = crm_get($S['prospects'], $o['pid']); if ($op && crm_domain($op['email']) === $dom) { $o['status'] = 'stopped'; $o['reason'] = 'company_replied'; $o['nextAt'] = null; } } unset($o); }
    $S['tasks'][] = ['id' => crm_uid('k'), 'cid' => $c['id'] ?? '', 'eid' => $eid, 'pid' => $p['id'], 'title' => 'Odpowiedz: ' . ($p['company'] ?: $from), 'desc' => '', 'at' => crm_ms(), 'done' => null, 'kind' => 'reply'];
    if ($c && !empty($c['settings']['ownerNotify'])) {
        $to = $S['settings']['testEmail'] ?? ''; if ($to && filter_var($to, FILTER_VALIDATE_EMAIL) && strtolower($to) !== strtolower($mb['email'])) crm_smtp($mb, $to, '[CRM] Odpowiedź: ' . ($p['company'] ?: $from), "Nowa odpowiedź w kampanii „{$c['name']}”\nOd: $from\nTemat: $subj\n\n" . mb_substr($body, 0, 2000) . "\n\nOdpowiedzi: " . rtrim($S['settings']['publicBase'], '/') . '/#/odpowiedzi', null, [], crm_mid($mb, crm_uid('n')));
    }
}

/* =========================================================== zapytania ze strony → prospekci */
function crm_import_inquiries(array &$S, bool $initial = false): int {
    if (empty($S['settings']['siteForm'])) return 0;
    $n = 0; $last = (int)($S['meta']['inqLast'] ?? 0); $max = $last;
    foreach (hs_read_jsonl('inquiries.jsonl') as $q) {
        $t = (int)($q['t'] ?? 0); if ($t <= $last) continue; $max = max($max, $t);
        $em = strtolower(trim((string)($q['email'] ?? ''))); if (!filter_var($em, FILTER_VALIDATE_EMAIL)) continue;
        $ex = false; foreach ($S['prospects'] as &$p) if (strtolower($p['email']) === $em) { $ex = true; $p['tags'] = array_values(array_unique(array_merge($p['tags'], [$S['settings']['siteFormTag']]))); } unset($p);
        if ($ex) continue;
        $nm = preg_split('~\s+~', trim((string)($q['name'] ?? '')), 2);
        $items = implode(', ', array_map(fn($i) => $i['name'] . ($i['qty'] ? ' (' . $i['qty'] . ')' : ''), (array)($q['items'] ?? [])));
        $S['prospects'][] = ['id' => crm_uid('p'), 'email' => $em, 'first' => $nm[0] ?? '', 'last' => $nm[1] ?? '', 'title' => '', 'company' => (string)($q['company'] ?? '') ?: crm_domain($em), 'www' => crm_domain($em), 'country' => '', 'countryName' => (string)($q['country'] ?? ''), 'lang' => in_array($q['lang'] ?? '', HS_LANGS, true) ? $q['lang'] : 'en', 'tags' => [$S['settings']['siteFormTag']], 'source' => 'Formularz strony – ' . date('Y-m-d', $t), 'consent' => 'zapytanie klienta', 'createdAt' => $t * 1000, 'notes' => mb_substr((string)($q['message'] ?? ''), 0, 500), 'fields' => $items ? ['pole1' => mb_substr($items, 0, 400)] : new stdClass];
        $n++;
    }
    $S['meta']['inqLast'] = $max;
    return $n;
}

/* =========================================================== statystyki (dla API) */
function crm_camp_stats(array $S, array $c): array {
    $cnt = []; $total = 0; $nexts = [];
    foreach ($S['enrollments'] as $e) if ($e['cid'] === $c['id']) { $total++; $cnt[$e['status']] = ($cnt[$e['status']] ?? 0) + 1; if ($e['nextAt'] && in_array($e['status'], ['queued', 'active'], true)) $nexts[] = $e['nextAt']; }
    $g = fn($k) => $cnt[$k] ?? 0;
    $contacted = []; $opened = []; $sent = 0; $sentToday = 0; $replies = 0; $auto = 0; $interested = 0; $unh = 0;
    $day = crm_dt(crm_ms())->setTime(0, 0)->getTimestamp() * 1000;
    foreach ($S['messages'] as $m) { if ($m['cid'] !== $c['id']) continue; if ($m['dir'] === 'out' && empty($m['test'])) { $sent++; $contacted[$m['eid']] = 1; if (($m['opens'] ?? 0) > 0) $opened[$m['eid']] = 1; if ($m['at'] >= $day) $sentToday++; } elseif ($m['dir'] === 'in') { if ($m['cls'] === 'reply') { $replies++; if (($m['interest'] ?? null) === 3) $interested++; if (empty($m['handled'])) $unh++; } if ($m['cls'] === 'auto') $auto++; } }
    $ct = count($contacted);
    $now = crm_ms();
    return ['total' => $total, 'pending' => $g('pending'), 'queued' => $g('queued'), 'active' => $g('active') + $g('waiting_task'), 'replied' => $g('replied'), 'bounced' => $g('bounced'), 'unsub' => $g('unsub'), 'finished' => $g('finished'), 'stopped' => $g('stopped'), 'check' => $g('check'),
        'contacted' => $ct, 'sent' => $sent, 'sentToday' => $sentToday, 'opened' => count($opened), 'openRate' => $ct ? count($opened) / $ct * 100 : null, 'replies' => $replies, 'replyRate' => $ct ? $g('replied') / $ct * 100 : null, 'bounceRate' => $ct ? $g('bounced') / $ct * 100 : null,
        'auto' => $auto, 'interested' => $interested, 'unhandled' => $unh, 'nextAt' => $nexts ? crm_next_window($S, $c, max(min($nexts), $now)) : null,
        'progress' => $total ? (int)round(($g('replied') + $g('bounced') + $g('unsub') + $g('finished') + $g('stopped')) / $total * 100) : 0];
}
function crm_series(array $S, callable $f, int $days): array {
    $out = []; $d0 = crm_dt(crm_ms())->setTime(0, 0)->getTimestamp() * 1000;
    $b = []; for ($i = $days - 1; $i >= 0; $i--) $b[] = ['d' => $d0 - $i * CRM_D, 'sent' => 0, 'replies' => 0, 'bounces' => 0];
    $start = $b[0]['d'];
    foreach ($S['messages'] as $m) { if ($m['at'] < $start || !empty($m['test']) || !$f($m)) continue; $i = (int)floor(($m['at'] - $start) / CRM_D); if (!isset($b[$i])) continue; if ($m['dir'] === 'out') $b[$i]['sent']++; elseif ($m['cls'] === 'reply') $b[$i]['replies']++; elseif ($m['cls'] === 'bounce') $b[$i]['bounces']++; }
    return $b;
}
function crm_step_stats(array $S, array $c): array {
    $out = [];
    foreach ($c['steps'] as $i => $s) {
        $o = array_values(array_filter($S['messages'], fn($m) => $m['cid'] === $c['id'] && $m['dir'] === 'out' && ($m['step'] ?? -1) === $i && empty($m['test'])));
        $in = array_values(array_filter($S['messages'], fn($m) => $m['cid'] === $c['id'] && $m['dir'] === 'in' && ($m['step'] ?? -1) === $i));
        $vars = [];
        foreach ($s['variants'] ?? [] as $v) { $ov = array_filter($o, fn($m) => ($m['variant'] ?? '') === $v['key']); $eids = array_column($ov, 'eid'); $vars[] = ['key' => $v['key'], 'on' => !empty($v['on']), 'sent' => count($ov), 'opened' => count(array_filter($ov, fn($m) => ($m['opens'] ?? 0) > 0)), 'replies' => count(array_filter($in, fn($m) => $m['cls'] === 'reply' && in_array($m['eid'], $eids, true)))]; }
        $out[] = ['sent' => count($o), 'opened' => count(array_filter($o, fn($m) => ($m['opens'] ?? 0) > 0)), 'replies' => count(array_filter($in, fn($m) => $m['cls'] === 'reply')), 'auto' => count(array_filter($in, fn($m) => $m['cls'] === 'auto')), 'bounces' => count(array_filter($in, fn($m) => $m['cls'] === 'bounce')), 'vars' => $vars];
    }
    return $out;
}
function crm_prospect_status(array $S, array $p): array {
    $x = crm_excluded($S, $p['email']);
    $en = array_values(array_filter($S['enrollments'], fn($e) => $e['pid'] === $p['id']));
    $cn = fn($cid) => (crm_get($S['campaigns'], $cid) ?? [])['name'] ?? '';
    if ($x) return ['k' => in_array($x['reason'], ['unsub', 'bounce', 'manual', 'gdpr', 'objection', 'complaint'], true) ? $x['reason'] : 'manual', 'cname' => $en ? $cn($en[0]['cid']) : null];
    foreach ($en as $e) if (in_array($e['status'], ['queued', 'active', 'waiting_task'], true)) return ['k' => 'in_campaign', 'cname' => $cn($e['cid']), 'cid' => $e['cid']];
    foreach ($en as $e) if ($e['status'] === 'replied') return ['k' => 'replied', 'cname' => $cn($e['cid']), 'cid' => $e['cid']];
    $fin = null; foreach ($en as $e) if (!empty($e['finishedAt']) && (!$fin || $e['finishedAt'] > $fin['finishedAt'])) $fin = $e;
    $cd = (int)($S['settings']['cooldownDays'] ?? 30) * CRM_D;
    if ($fin && crm_ms() - $fin['finishedAt'] < $cd) return ['k' => 'cooldown', 'cname' => $cn($fin['cid']), 'until' => $fin['finishedAt'] + $cd];
    return ['k' => 'free'];
}
function crm_preflight(array $S, array $c): array {
    $bl = []; $wa = [];
    if (!$c['steps']) $bl[] = 'Kampania nie ma kroków.';
    $L = $c['settings']['langs']; $def = $c['settings']['defaultLang'];
    foreach ($c['steps'] as $i => $s) {
        if ($s['type'] !== 'email' || !empty($s['skip'])) continue; $n = $i + 1;
        $on = array_filter($s['variants'], fn($v) => !empty($v['on'])); if (!$on) $bl[] = "Krok $n: wszystkie warianty są wyłączone.";
        foreach ($on as $v) foreach ($L as $l) {
            $ct = $v['content'][$l] ?? null; $LU = strtoupper($l);
            if (!$ct || trim((string)$ct['body']) === '') { if ($l === $def) $bl[] = "Krok $n, wariant {$v['key']}: brak treści w języku $LU."; else $wa[] = "Krok $n, wariant {$v['key']}: brak treści w języku $LU – odbiorcy $LU dostaną wersję " . strtoupper($def) . '.'; continue; }
            if (($s['thread'] ?? 'new') === 'new' && trim((string)$ct['subject']) === '') $bl[] = "Krok $n, wariant {$v['key']} ($LU): brak tematu.";
            $links = preg_match_all('~https?://~', $ct['body']); if ($links > 3) $wa[] = "Krok $n, wariant {$v['key']} ($LU): $links linki – więcej niż 3 pogarsza dostarczalność.";
            if (preg_match('~\{\{\s*(imię|imie)\s*\}\}~u', $ct['body'] . $ct['subject'])) $wa[] = "Krok $n, wariant {$v['key']}: pole {{imię}} bez wartości zastępczej – odbiorcy bez imienia trafią do „Do sprawdzenia”. Użyj np. {{imię|Dzień dobry}}.";
            if (preg_match('~(darmow|gratis|free!!!|100%|\$\$\$|!!!)~i', $ct['subject'])) $wa[] = "Krok $n, wariant {$v['key']}: temat zawiera słowa typowe dla spamu.";
        }
    }
    $pend = array_values(array_filter($S['enrollments'], fn($e) => $e['cid'] === $c['id'] && $e['status'] === 'pending'));
    if (!$pend && $c['status'] === 'draft') $bl[] = 'Brak odbiorców.';
    if (!$c['settings']['mailboxes']) $bl[] = 'Nie wybrano skrzynki nadawczej.';
    $perDay = 0;
    foreach ($c['settings']['mailboxes'] as $id) { $m = crm_get($S['mailboxes'], $id); if (!$m) { $bl[] = 'Wybrana skrzynka nie istnieje.'; continue; } $perDay += crm_mb_limits($m)['daily']; if ($m['status'] === 'error' || $m['breaker'] === 'open') $bl[] = "Skrzynka {$m['email']} ma błąd: " . ($m['statusNote'] ?: 'bezpiecznik otwarty'); if (!empty($m['paused'])) $wa[] = "Skrzynka {$m['email']} jest wstrzymana."; if (empty($m['imap'])) $wa[] = "Skrzynka {$m['email']} nie ma IMAP – odpowiedzi nie zatrzymają sekwencji."; elseif (!empty($m['imapErr'])) $wa[] = "IMAP {$m['email']}: {$m['imapErr']}"; }
    if (!$c['settings']['days']) $bl[] = 'Brak dni wysyłki.';
    if (!empty($S['settings']['brake'])) $bl[] = 'Włączony hamulec – cała wysyłka zatrzymana (Ustawienia).';
    if (crm_ms() - (int)($S['meta']['lastTick'] ?? 0) > 10 * 60000) $wa[] = 'Silnik wysyłki (cron) nie działał od ponad 10 minut – sprawdź zadanie cron na serwerze.';
    $miss = 0; $ex = 0;
    $first = null; foreach ($c['steps'] as $s) if ($s['type'] === 'email' && empty($s['skip'])) { $first = $s; break; }
    foreach ($pend as $e) { $p = crm_get($S['prospects'], $e['pid']); if (!$p) continue; if (crm_excluded($S, $p['email'])) $ex++; if ($first) { $v = null; foreach ($first['variants'] as $vv) if (!empty($vv['on'])) { $v = $vv; break; } $ct = $v ? crm_content($v, $e['lang'], $def) : null; if ($ct && crm_missing($ct['subject'] . ' ' . $ct['body'], crm_ctx($S, $e, $p, null))) $miss++; } }
    if ($miss) $wa[] = "$miss odbiorców nie ma danych do pól w treści – trafią do „Do sprawdzenia”.";
    if ($ex) $wa[] = "$ex odbiorców jest na liście wykluczeń – zostaną pominięci.";
    $perDay = max(1, min((int)$c['settings']['dailyNew'], $perDay ?: 1));
    $need = (int)ceil(count($pend) / $perDay);
    $totalDelay = 0; foreach ($c['steps'] as $i => $s) if ($i) $totalDelay += $s['delay']['unit'] === 'days' ? (int)$s['delay']['n'] : (int)$s['delay']['n'] / 24;
    $firstSend = crm_next_window($S, $c, max(crm_ms(), (int)($c['settings']['startAt'] ?? 0)));
    return ['blockers' => $bl, 'warnings' => array_values(array_unique($wa)), 'forecast' => ['recipients' => count($pend), 'perDay' => $perDay, 'daysNeeded' => $need, 'firstSend' => $firstSend, 'lastStep' => crm_add_delay($firstSend, $need + (int)ceil($totalDelay), 'days', true), 'totalDelay' => $totalDelay]];
}
