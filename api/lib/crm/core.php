<?php
declare(strict_types=1);
require_once dirname(__DIR__, 2) . '/mail-lib.php';
date_default_timezone_set('Europe/Warsaw');

if (!defined('HS_DATA')) define('HS_DATA', dirname(__DIR__, 2) . '/storage');
if (!defined('HS_LIB')) define('HS_LIB', __DIR__);
if (!defined('HS_LANGS')) define('HS_LANGS', ['pl', 'en', 'de', 'nl', 'ru']);

function hs_settings(bool $raw = false): array {
    $c = mcfg();
    $port = (int)($c['smtp_port'] ?? 465);
    $sec = $c['smtp_secure'] ?? ($port === 465 ? 'ssl' : 'tls');
    return ['mail' => ['to' => $c['email'], 'from_name' => 'Patryk Sienicki – SienickiWeb', 'smtp' => ['host' => $c['smtp_host'], 'port' => $port, 'secure' => $sec, 'user' => $c['email'], 'pass' => $c['password'], 'imap' => $c['imap_host'] ?? 'ssl0.ovh.net', 'imapPort' => (int)($c['imap_port'] ?? 993)]]];
}
function hs_read_jsonl(string $f): array { return []; }
function hs_ensure_data(): void { if (!is_dir(HS_DATA . '/crm')) @mkdir(HS_DATA . '/crm', 0750, true); }

function crm_import_contacts(array &$S): int {
    $n = 0;
    try { $rows = q('SELECT * FROM contacts ORDER BY id')->fetchAll(); } catch (Throwable $e) { return 0; }
    $have = []; foreach ($S['prospects'] as $p) $have[strtolower($p['email'])] = 1;
    foreach ($rows as $c) {
        $em = strtolower(trim((string)$c['email'])); if ($em === '' || isset($have[$em])) continue;
        $nm = preg_split('/\s+/u', trim((string)$c['name']), 2);
        $f = json_decode((string)($c['fields'] ?? '{}'), true) ?: [];
        $tags = array_values(array_filter(array_map('trim', explode(',', (string)$c['tags']))));
        $S['prospects'][] = ['id' => crm_uid('p'), 'email' => $em, 'first' => (string)($f['imie'] ?? ($nm[0] ?? '')), 'last' => (string)($f['nazwisko'] ?? ($nm[1] ?? '')), 'title' => (string)($f['stanowisko'] ?? ''), 'company' => (string)$c['company'] ?: (string)($f['firma'] ?? ''), 'www' => (string)($f['www'] ?? crm_domain($em)), 'country' => strtoupper(substr((string)($f['kraj'] ?? 'PL'), 0, 2)) ?: 'PL', 'lang' => 'pl', 'phone' => (string)($f['telefon'] ?? ''), 'tags' => $tags, 'source' => 'Poczta – kontakty', 'notes' => (string)$c['notes'], 'fields' => new stdClass, 'createdAt' => crm_ms()];
        $have[$em] = 1; $n++;
        if (in_array($c['status'], ['unsubscribed', 'bounced'], true)) $S['exclusions'][] = ['id' => crm_uid('x'), 'type' => 'email', 'value' => $em, 'reason' => $c['status'] === 'unsubscribed' ? 'unsub' : 'bounce', 'note' => 'z poczty', 'at' => crm_ms(), 'auto' => true, 'active' => true];
    }
    return $n;
}
